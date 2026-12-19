import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, test, vi } from "vitest";
import { publicContactEmail } from "./check-clean.ts";
import { checkHistory } from "./check-history.ts";
import { checkCommits, commitRange } from "./check-identity.ts";
import * as identity from "./check-identity.ts";

const project = fileURLToPath(new URL("..", import.meta.url));
const contact = publicContactEmail;
const phone = ["0412", "345", "678"].join(" ");
const zeros = "0".repeat(40);
const roots: string[] = [];

const env: NodeJS.ProcessEnv = {
  ...process.env,
  ...Object.fromEntries(Object.keys(process.env).flatMap((key) => (key.startsWith("GIT_") ? [[key, undefined]] : []))),
};

function git(root: string, args: readonly string[]): string {
  const result = spawnSync("git", args, { cwd: root, env, encoding: "utf8" });
  if (result.status !== 0) throw new Error(`git ${args.join(" ")}: ${result.stderr}`);
  return result.stdout.trim();
}

function fakeToken(): string {
  const alphabet = [97, 65, 48].flatMap((start) =>
    Array.from({ length: start === 48 ? 10 : 26 }, (_, i) => String.fromCharCode(start + i)),
  );
  return `ghp_${Array.from({ length: 36 }, (_, i) => alphabet[(i * 7 + 3) % alphabet.length]).join("")}`;
}

function write(root: string, files: Readonly<Record<string, string | null>>, message: string): string {
  for (const [path, text] of Object.entries(files)) {
    if (text === null) git(root, ["rm", "--quiet", path]);
    else {
      writeFileSync(join(root, path), text);
      git(root, ["add", path]);
    }
  }
  git(root, ["commit", "--quiet", "-m", message]);
  return git(root, ["rev-parse", "HEAD"]);
}

function repo(rootFiles: Readonly<Record<string, string>> = { "a.ts": "export const a = 1;\n" }): string {
  const root = mkdtempSync(join(tmpdir(), "check-history-"));
  roots.push(root);
  git(root, ["init", "--quiet", "--initial-branch=main"]);
  git(root, ["config", "user.name", "Fixture Author"]);
  git(root, ["config", "user.email", contact]);
  git(root, ["config", "core.hooksPath", "no-hooks"]);
  copyFileSync(join(project, ".secretlintrc.json"), join(root, ".secretlintrc.json"));
  symlinkSync(join(project, "node_modules"), join(root, "node_modules"), "junction");
  writeFileSync(join(root, ".gitignore"), "node_modules\n");
  write(root, { ".gitignore": "node_modules\n", ".secretlintrc.json": "{}\n", ...rootFiles }, "base");
  copyFileSync(join(project, ".secretlintrc.json"), join(root, ".secretlintrc.json"));
  git(root, ["switch", "--quiet", "-c", "feature"]);
  return root;
}

afterEach(() => {
  vi.restoreAllMocks();
  for (const root of roots.splice(0)) {
    const link = join(root, "node_modules");
    if (existsSync(link) && lstatSync(link).isSymbolicLink()) unlinkSync(link);
    rmSync(root, { recursive: true, force: true });
  }
});

describe("check-history", () => {
  test("fails when Git cannot enumerate a commit tree", () => {
    const revision = "main..HEAD";
    const commit = "a".repeat(40);
    const payload = "tree fixture\n\nA commit message\n";
    const batch = `${commit} commit ${Buffer.byteLength(payload)}\n${payload}\n`;
    const result = (text: string, ok = true) => ({ ok, absent: false, out: Buffer.from(text) });
    vi.spyOn(identity, "commitRange").mockReturnValue({ revisions: [revision] });
    vi.spyOn(identity, "git")
      .mockReturnValueOnce(result("", false))
      .mockReturnValueOnce(result(`${commit}\n`))
      .mockReturnValueOnce(result(batch))
      .mockReturnValueOnce(result(`${commit}\n`))
      .mockReturnValueOnce(result("", false));
    expect(checkHistory(project)).toEqual([`history/read: git diff-tree -r failed for ${commit}`]);
  });

  test("fails when a successful Git batch has an incomplete object payload", () => {
    const revision = "main..HEAD";
    const commit = "a".repeat(40);
    vi.spyOn(identity, "commitRange").mockReturnValue({ revisions: [revision] });
    vi.spyOn(identity, "git")
      .mockReturnValueOnce({ ok: false, absent: false, out: Buffer.alloc(0) })
      .mockReturnValueOnce({ ok: true, absent: false, out: Buffer.from(`${commit}\n`) })
      .mockReturnValueOnce({ ok: true, absent: false, out: Buffer.from(`${commit} commit 42\npartial\n`) });
    expect(checkHistory(project)).toEqual([
      `history/read: git cat-file --batch for ${revision}: incomplete payload for ${commit}`,
    ]);
  });

  test("fails a phone number that one commit adds and the next removes, naming the commit and path", () => {
    const root = repo();
    const added = write(root, { "phone.ts": `export const phone = "${phone}";\n` }, "add");
    write(root, { "phone.ts": 'export const phone = "";\n' }, "remove");
    expect(checkHistory(root)).toEqual([
      `clean/phone: ${added.slice(0, 12)}:phone.ts:1: a phone number may not enter the repo`,
    ]);
  }, 60_000);

  test("fails a token cherry-picked in and later deleted, through secretlint", () => {
    const root = repo();
    git(root, ["switch", "--quiet", "-c", "side", "main"]);
    const side = write(root, { "leak.ts": `export const token = "${fakeToken()}";\n` }, "leak");
    git(root, ["switch", "--quiet", "feature"]);
    git(root, ["cherry-pick", side]);
    const picked = git(root, ["rev-parse", "HEAD"]).slice(0, 12);
    write(root, { "leak.ts": null }, "delete");
    const problems = checkHistory(root);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/^commit\/secrets: /);
    expect(problems[0]).toContain(`${picked}/leak.ts`);
  }, 60_000);

  test("fails a token in a file the commit's own .gitignore matches", () => {
    const root = repo();
    writeFileSync(join(root, ".gitignore"), "node_modules\n.env*\n");
    writeFileSync(join(root, ".env.example"), `GITHUB_TOKEN=${fakeToken()}\n`);
    git(root, ["add", ".gitignore"]);
    git(root, ["add", "-f", ".env.example"]);
    git(root, ["commit", "--quiet", "-m", "Add a template"]);
    const added = git(root, ["rev-parse", "HEAD"]).slice(0, 12);
    const problems = checkHistory(root);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/^commit\/secrets: /);
    expect(problems[0]).toContain(`${added}/.env.example`);
  }, 60_000);

  test("fails a token in a commit message, naming the commit and the message", () => {
    const root = repo();
    const leak = write(root, { "b.ts": "export const b = 1;\n" }, `Add b\n\nDebug credential: ${fakeToken()}`).slice(
      0,
      12,
    );
    const problems = checkHistory(root);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/^commit\/secrets: /);
    expect(problems[0]).toContain(`${leak}/message`);
  }, 60_000);

  test("fails a number a merge commit adds by itself", () => {
    const root = repo();
    git(root, ["switch", "--quiet", "-c", "side", "main"]);
    write(root, { "b.ts": "export const b = 1;\n" }, "side");
    git(root, ["switch", "--quiet", "feature"]);
    git(root, ["merge", "--quiet", "--no-ff", "--no-commit", "side"]);
    writeFileSync(join(root, "b.ts"), `export const b = "${phone}";\n`);
    git(root, ["add", "b.ts"]);
    git(root, ["commit", "--quiet", "-m", "merge"]);
    const merge = git(root, ["rev-parse", "HEAD"]).slice(0, 12);
    expect(checkHistory(root)).toEqual([expect.stringMatching(new RegExp(`^clean/phone: ${merge}:b\\.ts:1: `))]);
  }, 60_000);

  test("reads only the commits main lacks when the base is all zeros, as on a new branch", () => {
    const root = repo({ "a.ts": `export const a = "${phone}";\n` });
    write(root, { "b.ts": "export const b = 1;\n" }, "clean");
    expect(checkHistory(root)).toEqual([]);
    expect(checkHistory(root, zeros, "HEAD")).toEqual([]);
    git(root, ["update-ref", "refs/remotes/origin/main", "main"]);
    git(root, ["branch", "--quiet", "-D", "main"]);
    expect(checkHistory(root, zeros, "HEAD")).toEqual([]);
  }, 60_000);

  test("reads the whole history when the base is all zeros and there is no main to compare with", () => {
    const root = repo({ "a.ts": `export const a = "${phone}";\n` });
    write(root, { "b.ts": "export const b = 1;\n" }, "clean");
    git(root, ["branch", "--quiet", "-D", "main"]);
    expect(checkHistory(root, zeros, "HEAD")).toEqual([expect.stringMatching(/^clean\/phone: [0-9a-f]{12}:a\.ts:1: /)]);
  }, 60_000);

  test("reads the pushed range from before to the new head", () => {
    const root = repo();
    const before = write(root, { "b.ts": `export const b = "${phone}";\n` }, "old");
    const head = write(root, { "c.ts": "export const c = 1;\n" }, "new");
    expect(checkHistory(root, before, head)).toEqual([]);
    expect(checkHistory(root, `${before}~1`, head)).toHaveLength(1);
  }, 60_000);

  test("checks identity over the commits main lacks when the base is all zeros", () => {
    const root = repo();
    expect(checkCommits(root, zeros, "HEAD")).toEqual([]);
  }, 60_000);

  test("checks the whole history of a fresh clone whose push base was force-pushed away, and says so", () => {
    const root = repo({ "a.ts": `export const a = "${phone}";\n` });
    write(root, { "b.ts": "export const b = 1;\n" }, "first");
    const replaced = git(root, ["rev-parse", "HEAD"]);
    git(root, ["commit", "--quiet", "--amend", "-m", "first, reworded"]);
    git(root, ["reflog", "expire", "--expire=now", "--all"]);
    git(root, ["gc", "--quiet", "--prune=now"]);
    const clone = mkdtempSync(join(tmpdir(), "check-history-clone-"));
    roots.push(clone);
    git(clone, ["clone", "--quiet", "--no-local", "--branch", "feature", root, "."]);
    symlinkSync(join(project, "node_modules"), join(clone, "node_modules"), "junction");
    copyFileSync(join(project, ".secretlintrc.json"), join(clone, ".secretlintrc.json"));
    expect(spawnSync("git", ["cat-file", "-e", `${replaced}^{commit}`], { cwd: clone, env }).status).not.toBe(0);
    const range = commitRange(clone, replaced, "HEAD");
    expect(range).toEqual({
      revisions: ["HEAD"],
      note: `CHECK_RANGE_BASE ${replaced} is not a commit in this clone, so the whole history from the root is checked`,
    });
    expect(checkCommits(clone, replaced, "HEAD")).toEqual([]);
    expect(checkHistory(clone, replaced, "HEAD")).toEqual([
      expect.stringMatching(/^clean\/phone: [0-9a-f]{12}:a\.ts:1: /),
    ]);
  }, 60_000);

  test("fails a commit message that holds a phone number or a second address, and passes a merge", () => {
    const root = repo();
    git(root, ["switch", "--quiet", "-c", "side", "main"]);
    write(root, { "b.ts": "export const b = 1;\n" }, "side");
    git(root, ["switch", "--quiet", "feature"]);
    git(root, ["merge", "--quiet", "--no-ff", "-m", "Merge side", "side"]);
    expect(checkHistory(root)).toEqual([]);
    const ring = write(root, { "c.ts": "export const c = 1;\n" }, `Add c\n\nRing ${phone}`);
    const ask = write(
      root,
      { "d.ts": "export const d = 1;\n" },
      `Add d\n\nAsk ${["referee", "example.org"].join(" at ")} dot org`,
    );
    expect(checkHistory(root)).toEqual([
      `clean/email: ${ask.slice(0, 12)} message:3: the only email address allowed is the contact address`,
      `clean/phone: ${ring.slice(0, 12)} message:3: a phone number may not enter the repo`,
    ]);
  }, 60_000);

  test("passes the Claude co-author trailer only in commits up to the last one before the rule", () => {
    const root = repo();
    const trailer = `Co-Authored-By: Claude Opus 5.5 <${["noreply", "anthropic.com"].join("@")}>`;
    const absent = "1".repeat(40);
    const old = write(root, { "b.ts": "export const b = 1;\n" }, `Add b\n\n${trailer}`);
    const oldAsk = write(
      root,
      { "c.ts": "export const c = 1;\n" },
      `Add c\n\nAsk ${["referee", "example.org"].join(" at ")} dot org`,
    );
    const fresh = write(root, { "d.ts": "export const d = 1;\n" }, `Add d\n\n${trailer}`);
    const email = (commit: string) =>
      `clean/email: ${commit.slice(0, 12)} message:3: the only email address allowed is the contact address`;
    expect(checkHistory(root, absent, "HEAD", oldAsk)).toEqual([email(fresh), email(oldAsk)]);
    expect(checkHistory(root, oldAsk, "HEAD", oldAsk)).toEqual([email(fresh)]);
    expect(checkHistory(root, absent, "HEAD", absent)).toEqual([email(fresh), email(oldAsk), email(old)]);
  }, 60_000);

  test("reads a blob by object ID whatever bytes its path holds, and fails a missing one", () => {
    const root = repo();
    const blob = (text: string) =>
      spawnSync("git", ["hash-object", "-w", "--stdin"], {
        cwd: root,
        env,
        input: text,
        encoding: "utf8",
      }).stdout.trim();
    const entry = (oid: string, path: Buffer) =>
      Buffer.concat([Buffer.from(`100644 blob ${oid}\t`), path, Buffer.from([0])]);
    const base = git(root, ["rev-parse", "HEAD"]);
    const odd = Buffer.from([0x63, 0x61, 0x66, 0xe9, 0x2e, 0x74, 0x73]);
    const absent = "1".repeat(40);
    const tree = spawnSync("git", ["mktree", "-z", "--missing"], {
      cwd: root,
      env,
      input: Buffer.concat([entry(blob(`export const p = "${phone}";\n`), odd), entry(absent, Buffer.from("gone.ts"))]),
    })
      .stdout.toString("utf8")
      .trim();
    const commit = spawnSync("git", ["commit-tree", tree, "-p", base, "-m", "Add odd paths"], {
      cwd: root,
      env,
      encoding: "utf8",
    }).stdout.trim();
    const short = commit.slice(0, 12);
    expect(checkHistory(root, base, commit).sort()).toEqual([
      `clean/phone: ${short}:caf\\xe9.ts:1: a phone number may not enter the repo`,
      `history/missing: ${short}:gone.ts: blob ${absent} is missing from this clone`,
    ]);
  }, 60_000);
});
