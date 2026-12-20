import { type Range, commitRange, git, runRangeCheck } from "./check-identity.ts";
import { scanMessage } from "./check-clean.ts";
import { type Blob, type Stored, scanBlobs, scanStoredMessages, secretlintBin } from "./pre-commit.ts";

type Change = { readonly commit: string; readonly oid: string; readonly path: Buffer };

class HistoryReadError extends Error {}

function readGit(repo: string, args: readonly string[], revision: string, input?: string): Buffer {
  const result = git(repo, args, input);
  if (!result.ok) throw new HistoryReadError(`git ${args.slice(0, 2).join(" ")} failed for ${revision}`);
  return result.out;
}

function fields(out: Buffer, separator: number, operation: string): Buffer[] {
  if (out.length > 0 && out.at(-1) !== separator) {
    throw new HistoryReadError(`${operation}: unterminated output`);
  }
  const parts: Buffer[] = [];
  let start = 0;
  for (let end = out.indexOf(separator, start); end !== -1; end = out.indexOf(separator, start)) {
    parts.push(out.subarray(start, end));
    start = end + 1;
  }
  return parts;
}

function utf8(bytes: Buffer): string | undefined {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return undefined;
  }
}

export function readablePath(path: Buffer): string {
  const text = utf8(path);
  if (text !== undefined && !/[\p{Cc}\\]/u.test(text)) return text;
  return [...path]
    .map((byte) =>
      byte === 0x5c
        ? "\\\\"
        : byte >= 0x20 && byte < 0x7f
          ? String.fromCharCode(byte)
          : `\\x${byte.toString(16).padStart(2, "0")}`,
    )
    .join("");
}

function scratchName(path: string): string {
  return path.replace(/[^A-Za-z0-9._/-]/g, (char) =>
    [...Buffer.from(char, "utf8")].map((byte) => `%${byte.toString(16).padStart(2, "0")}`).join(""),
  );
}

function changes(repo: string, commit: string): Change[] {
  const parentLine = readGit(repo, ["rev-list", "--parents", "-n", "1", commit], commit).toString("latin1");
  const parentFields = parentLine.trimEnd().split(" ");
  if (!parentLine.endsWith("\n") || parentFields[0] !== commit || parentFields.some((oid) => !isOid(oid))) {
    throw new HistoryReadError(`git rev-list --parents for ${commit}: invalid parent list`);
  }
  const parents = parentFields.length - 1;
  const shape = parents > 1 ? ["--cc"] : ["--root"];
  const operation = `git diff-tree for ${commit}`;
  const tokens = fields(
    readGit(
      repo,
      ["diff-tree", "-r", "-z", "--raw", "--no-renames", "--no-commit-id", "--diff-filter=d", ...shape, commit],
      commit,
    ),
    0x00,
    operation,
  );
  const found: Change[] = [];
  for (let index = 0; index < tokens.length; index += 2) {
    const header = (tokens[index] ?? Buffer.alloc(0)).toString("latin1");
    const colons = /^:+/.exec(header)?.[0].length ?? 0;
    const parts = header.slice(colons).split(" ");
    const mode = parts[colons] ?? "";
    const oid = parts[2 * colons + 1] ?? "";
    const path = tokens[index + 1];
    if (colons === 0 || !/^\d{6}$/.test(mode) || !isOid(oid) || path === undefined || path.length === 0) {
      throw new HistoryReadError(`${operation}: invalid change record`);
    }
    if (mode === "160000" || /^0+$/.test(oid)) continue;
    found.push({ commit, oid, path });
  }
  return found;
}

function isOid(oid: string): boolean {
  return /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(oid);
}

type Read = { readonly kind: "found"; readonly bytes: Buffer } | { readonly kind: "missing" };

function readObjects(repo: string, oids: readonly string[], type: "commit" | "blob", revision: string): Read[] {
  if (oids.length === 0) return [];
  const out = readGit(repo, ["cat-file", "--batch"], revision, oids.map((oid) => `${oid}\n`).join(""));
  const operation = `git cat-file --batch for ${revision}`;
  const reads: Read[] = [];
  let position = 0;
  for (const oid of oids) {
    const end = out.indexOf(0x0a, position);
    if (end === -1) throw new HistoryReadError(`${operation}: incomplete header for ${oid}`);
    const header = out.toString("latin1", position, end);
    position = end + 1;
    if (header === `${oid} missing`) {
      reads.push({ kind: "missing" });
      continue;
    }
    const [object, objectType, length = "", ...extra] = header.split(" ");
    const size = Number(length);
    if (object !== oid || objectType !== type || !/^\d+$/.test(length) || !Number.isSafeInteger(size) || extra.length) {
      throw new HistoryReadError(`${operation}: invalid ${type} header for ${oid}`);
    }
    const delimiter = position + size;
    if (out[delimiter] !== 0x0a) throw new HistoryReadError(`${operation}: incomplete payload for ${oid}`);
    reads.push({ kind: "found", bytes: out.subarray(position, delimiter) });
    position = delimiter + 1;
  }
  if (position !== out.length) throw new HistoryReadError(`${operation}: unexpected trailing output`);
  return reads;
}

function message(commit: Buffer): Buffer {
  const end = commit.indexOf("\n\n");
  return end === -1 ? Buffer.alloc(0) : commit.subarray(end + 2);
}

const lastCommitBeforeTrailerRule = "2c5ec546689b30cdce239f21d952107f1df0b779";

export function checkHistory(
  repo: string,
  base?: string,
  head?: string,
  trailerRuleBase = lastCommitBeforeTrailerRule,
): string[] {
  return checkHistoryRange(repo, commitRange(repo, base, head), trailerRuleBase);
}

function checkHistoryRange(repo: string, range: Range, trailerRuleBase = lastCommitBeforeTrailerRule): string[] {
  if ("problem" in range) return [`history/range: ${range.problem}`];
  try {
    return scanHistory(repo, range.revisions, commitsUpTo(repo, trailerRuleBase));
  } catch (error) {
    if (!(error instanceof HistoryReadError)) throw error;
    return [`history/read: ${error.message}`];
  }
}

function commitsUpTo(repo: string, commit: string): ReadonlySet<string> {
  if (!git(repo, ["cat-file", "-e", `${commit}^{commit}`]).ok) return new Set();
  const lines = fields(readGit(repo, ["rev-list", commit], commit), 0x0a, `git rev-list for ${commit}`);
  return new Set(lines.map((line) => line.toString("latin1")));
}

function scanHistory(repo: string, revisions: readonly string[], beforeTrailerRule: ReadonlySet<string>): string[] {
  const revision = revisions.join(" ");
  const commits = fields(
    readGit(repo, ["rev-list", "--end-of-options", ...revisions], revision),
    0x0a,
    `git rev-list for ${revision}`,
  ).map((line) => line.toString("latin1"));
  if (commits.some((oid) => !isOid(oid)))
    throw new HistoryReadError(`git rev-list for ${revision}: invalid commit list`);
  const problems: string[] = [];
  const messages: Stored[] = [];
  readObjects(repo, commits, "commit", revision).forEach((read, index) => {
    const commit = commits[index] ?? "";
    const short = commit.slice(0, 12);
    if (read.kind === "missing") problems.push(`history/missing: ${short}: the commit is missing from this clone`);
    else {
      const stored = message(read.bytes);
      problems.push(...scanMessage(stored, `${short} message`, beforeTrailerRule.has(commit)));
      messages.push({ scratchPath: `${short}/message`, bytes: stored });
    }
  });
  const found = commits.flatMap((commit) => changes(repo, commit));
  const blobs: Blob[] = [];
  readObjects(
    repo,
    found.map((change) => change.oid),
    "blob",
    revision,
  ).forEach((read, index) => {
    const change = found[index];
    if (change === undefined) return;
    const short = change.commit.slice(0, 12);
    const path = readablePath(change.path);
    if (read.kind === "missing") {
      problems.push(`history/missing: ${short}:${path}: blob ${change.oid} is missing from this clone`);
      return;
    }
    blobs.push({ path, label: `${short}:${path}`, scratchPath: `${short}/${scratchName(path)}`, bytes: read.bytes });
  });
  const bin = secretlintBin(repo);
  return [
    ...problems,
    ...scanStoredMessages(repo, bin, messages, "a commit message in the range"),
    ...scanBlobs(repo, bin, blobs, "content added in the commit range"),
  ];
}

if (import.meta.main) runRangeCheck("check-history", checkHistoryRange);
