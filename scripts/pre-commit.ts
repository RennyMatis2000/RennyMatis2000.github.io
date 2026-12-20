import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { publicContactEmail, scanFile, scanMessage } from "./check-clean.ts";

const contactAddress = publicContactEmail.toLowerCase();
const chunkSize = 100;
const chunkChars = 8000;

export type Blob = {
  readonly path: string;
  readonly label: string;
  readonly scratchPath: string;
  readonly bytes: Buffer;
};

export type Stored = {
  readonly scratchPath: string;
  readonly bytes: Buffer;
};

function git(repo: string, args: readonly string[]): Buffer {
  return execFileSync("git", args, { cwd: repo, maxBuffer: 256 * 1024 * 1024 });
}

export function checkIdentity(repo: string): string[] {
  const roles: [string, string][] = [
    ["author", "GIT_AUTHOR_IDENT"],
    ["committer", "GIT_COMMITTER_IDENT"],
  ];
  const problems: string[] = [];
  for (const [role, variable] of roles) {
    const ident = git(repo, ["var", variable]).toString("utf8");
    const address = /<([^>]*)>/.exec(ident)?.[1] ?? "";
    if (address.toLowerCase() !== contactAddress) {
      problems.push(
        `commit/identity: the ${role} address must be the contact address; set it with git config user.email`,
      );
    }
  }
  return problems;
}

export function secretlintBin(repo: string): string {
  return join(repo, "node_modules", "secretlint", "bin", "secretlint.js");
}

function skippedByDefault(part: string): boolean {
  const name = part.toLowerCase();
  return (
    name === ".git" ||
    name === "node_modules" ||
    name.startsWith(".secretlintrc") ||
    name.startsWith(".secretlintignore")
  );
}

export function scratchPathFor(path: string): string {
  return path
    .split("/")
    .map((part) => (skippedByDefault(part) ? `_${part}` : part))
    .join("/");
}

export function missingBin(bin: string): string {
  return `commit/setup: ${bin} is missing; run npm ci in this checkout first`;
}

function groups(paths: readonly string[]): string[][] {
  const batches: string[][] = [];
  let batch: string[] = [];
  let length = 0;
  for (const path of paths) {
    if (batch.length >= chunkSize || (batch.length > 0 && length + path.length + 3 > chunkChars)) {
      batches.push(batch);
      batch = [];
      length = 0;
    }
    batch.push(path);
    length += path.length + 3;
  }
  if (batch.length > 0) batches.push(batch);
  return batches;
}

export function runSecretlint(
  repo: string,
  bin: string,
  cwd: string,
  paths: readonly string[],
  what: string,
): string[] {
  if (!existsSync(bin)) return [missingBin(bin)];
  const problems: string[] = [];
  for (const batch of groups(paths)) {
    const result = spawnSync(
      process.execPath,
      [bin, "--secretlintrc", join(repo, ".secretlintrc.json"), "--no-gitignore", "--no-glob", ...batch],
      { cwd, encoding: "utf8" },
    );
    if (result.status !== 0) {
      problems.push(`commit/secrets: secretlint failed on ${what}\n${result.stdout}${result.stderr}`);
    }
  }
  return problems;
}

function intoScratch(prefix: string, items: readonly Stored[], run: (cwd: string, paths: string[]) => string[]) {
  const scratch = mkdtempSync(join(tmpdir(), prefix));
  try {
    const paths = items.map((item) => {
      const relative = scratchPathFor(item.scratchPath);
      const target = join(scratch, relative);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, item.bytes);
      return relative;
    });
    return run(scratch, paths);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

export function scanBlobs(repo: string, bin: string, blobs: readonly Blob[], what: string): string[] {
  if (!existsSync(bin)) return [missingBin(bin)];
  if (blobs.length === 0) return [];
  const problems = blobs.flatMap((blob) => scanFile(blob.path, blob.bytes, blob.label));
  return [
    ...problems,
    ...intoScratch("scan-blobs-", blobs, (cwd, paths) => runSecretlint(repo, bin, cwd, paths, what)),
  ];
}

export function scanStoredMessages(repo: string, bin: string, messages: readonly Stored[], what: string): string[] {
  if (!existsSync(bin)) return [missingBin(bin)];
  if (messages.length === 0) return [];
  return intoScratch("scan-messages-", messages, (cwd, paths) => runSecretlint(repo, bin, cwd, paths, what));
}

export function scanStaged(repo: string, bin: string): string[] {
  const staged = git(repo, ["diff", "--cached", "--name-only", "-z", "--diff-filter=d"])
    .toString("utf8")
    .split("\0")
    .filter((file) => file !== "");
  const blobs = staged.map((path) => ({
    path,
    label: path,
    scratchPath: path,
    bytes: git(repo, ["show", `:${path}`]),
  }));
  return scanBlobs(repo, bin, blobs, "the staged content");
}

export function commentChar(repo: string): string {
  const value = spawnSync("git", ["config", "--get", "core.commentChar"], { cwd: repo, encoding: "utf8" }).stdout;
  const char = value.replace(/\r?\n$/, "");
  return char === "" || char === "auto" ? "#" : char;
}

export function storedMessage(bytes: Buffer, comment: string): Buffer {
  const marker = Buffer.from(comment, "utf8");
  const scissors = Buffer.from(`${comment} ------------------------ >8 ------------------------`, "utf8");
  const kept: Buffer[] = [];
  let start = 0;
  while (start <= bytes.length) {
    const newline = bytes.indexOf(0x0a, start);
    const end = newline === -1 ? bytes.length : newline;
    const line = bytes.subarray(start, end);
    const bare = line.at(-1) === 0x0d ? line.subarray(0, -1) : line;
    if (bare.equals(scissors)) break;
    kept.push(bare.subarray(0, marker.length).equals(marker) ? Buffer.alloc(0) : line);
    if (newline === -1) break;
    start = newline + 1;
  }
  return Buffer.from(kept.map((line) => line.toString("latin1")).join("\n"), "latin1");
}

if (import.meta.main) {
  const repo = git(process.cwd(), ["rev-parse", "--show-toplevel"]).toString("utf8").trim();
  const merge = process.argv.includes("--merge");
  const messageFlag = process.argv.indexOf("--message");
  const messageFile = messageFlag === -1 ? undefined : process.argv[messageFlag + 1];
  const stored = messageFile === undefined ? undefined : storedMessage(readFileSync(messageFile), commentChar(repo));
  const problems =
    stored !== undefined
      ? [
          ...scanMessage(stored, "commit message"),
          ...scanStoredMessages(
            repo,
            secretlintBin(repo),
            [{ scratchPath: "message", bytes: stored }],
            "the commit message",
          ),
        ]
      : [...checkIdentity(repo), ...(merge ? [] : scanStaged(repo, secretlintBin(repo)))];
  for (const problem of problems) process.stderr.write(`${problem}\n`);
  if (problems.length > 0) process.exitCode = 1;
}
