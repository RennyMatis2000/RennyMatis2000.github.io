import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, test } from "vitest";
import { publicContactEmail } from "./check-clean.ts";

const project = fileURLToPath(new URL("..", import.meta.url));
const script = join(project, "scripts", "pre-commit.ts").replaceAll("\\", "/");
const contact = publicContactEmail;
const env: NodeJS.ProcessEnv = {
  ...process.env,
  ...Object.fromEntries(Object.keys(process.env).flatMap((key) => (key.startsWith("GIT_") ? [[key, undefined]] : []))),
};
const repos: string[] = [];

const manifest: unknown = JSON.parse(readFileSync(join(project, "package.json"), "utf8"));
const hooks =
  typeof manifest === "object" && manifest !== null && "simple-git-hooks" in manifest
    ? manifest["simple-git-hooks"]
    : undefined;
const messageCommand =
  typeof hooks === "object" && hooks !== null && "commit-msg" in hooks && typeof hooks["commit-msg"] === "string"
    ? hooks["commit-msg"]
    : "";
const messageHook = messageCommand.replace("scripts/pre-commit.ts", `"${script}"`);

function git(
  root: string,
  args: readonly string[],
  extra: Readonly<Record<string, string>> = {},
): { status: number | null; output: string } {
  const result = spawnSync("git", args, { cwd: root, env: { ...env, ...extra }, encoding: "utf8" });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

function editor(root: string, prepend: string, append = ""): Readonly<Record<string, string>> {
  const path = join(root, "..", `${root.split(/[\\/]/).pop() ?? "x"}-editor.mjs`);
  repos.push(path);
  writeFileSync(
    path,
    [
      'import { readFileSync, writeFileSync } from "node:fs";',
      "const file = process.argv[process.argv.length - 1];",
      `writeFileSync(file, ${JSON.stringify(prepend)} + readFileSync(file, "utf8") + ${JSON.stringify(append)});`,
      "",
    ].join("\n"),
  );
  return { GIT_EDITOR: `node "${path.replaceAll("\\", "/")}"` };
}

function repo({ email = contact, modules = true } = {}): string {
  const root = mkdtempSync(join(tmpdir(), "pre-commit-"));
  repos.push(root);
  git(root, ["init", "--quiet"]);
  git(root, ["config", "user.name", "Fixture Author"]);
  git(root, ["config", "user.email", email]);
  mkdirSync(join(root, "hooks"));
  writeFileSync(join(root, "hooks", "pre-commit"), `#!/bin/sh\nexec node "${script}"\n`, { mode: 0o755 });
  writeFileSync(join(root, "hooks", "pre-merge-commit"), `#!/bin/sh\nexec node "${script}" --merge\n`, {
    mode: 0o755,
  });
  writeFileSync(join(root, "hooks", "commit-msg"), `#!/bin/sh\n${messageHook}\n`, { mode: 0o755 });
  git(root, ["config", "core.hooksPath", "hooks"]);
  copyFileSync(join(project, ".secretlintrc.json"), join(root, ".secretlintrc.json"));
  if (modules) symlinkSync(join(project, "node_modules"), join(root, "node_modules"), "junction");
  writeFileSync(join(root, ".gitignore"), "node_modules\n");
  return root;
}

function commit(root: string, files: Readonly<Record<string, string>>): { status: number | null; output: string } {
  for (const [path, text] of Object.entries(files)) writeFileSync(join(root, path), text);
  git(root, ["add", ...Object.keys(files)]);
  return git(root, ["commit", "--quiet", "-m", "change"]);
}

function fakeToken(): string {
  const alphabet = [97, 65, 48].flatMap((start) =>
    Array.from({ length: start === 48 ? 10 : 26 }, (_, i) => String.fromCharCode(start + i)),
  );
  return `ghp_${Array.from({ length: 36 }, (_, i) => alphabet[(i * 7 + 3) % alphabet.length]).join("")}`;
}

afterEach(() => {
  for (const root of repos.splice(0)) {
    const link = join(root, "node_modules");
    if (existsSync(link) && lstatSync(link).isSymbolicLink()) unlinkSync(link);
    rmSync(root, { recursive: true, force: true });
  }
});

describe("pre-commit hook", () => {
  test("blocks a staged token even when the working copy is clean", () => {
    const root = repo();
    writeFileSync(join(root, "leak.ts"), `export const token = "${fakeToken()}";\n`);
    git(root, ["add", "leak.ts", ".gitignore", ".secretlintrc.json"]);
    writeFileSync(join(root, "leak.ts"), 'export const token = "";\n');
    const result = git(root, ["commit", "--quiet", "-m", "leak"]);
    expect(result.status).not.toBe(0);
    expect(result.output).toMatch(/commit\/secrets: /);
    expect(git(root, ["rev-parse", "--verify", "HEAD"]).status).not.toBe(0);
  }, 30_000);

  test("blocks a staged token in a file the staged .gitignore matches", () => {
    const root = repo();
    writeFileSync(join(root, ".gitignore"), "node_modules\n.env*\n");
    writeFileSync(join(root, ".env.example"), `GITHUB_TOKEN=${fakeToken()}\n`);
    git(root, ["add", ".gitignore", ".secretlintrc.json"]);
    git(root, ["add", "-f", ".env.example"]);
    const result = git(root, ["commit", "--quiet", "-m", "Add a template"]);
    expect(result.status).not.toBe(0);
    expect(result.output).toMatch(/commit\/secrets: /);
    expect(result.output).toContain(".env.example");
    expect(git(root, ["rev-parse", "--verify", "HEAD"]).status).not.toBe(0);
  }, 30_000);

  test("blocks a staged token that a staged .secretlintignore names", () => {
    const root = repo();
    writeFileSync(join(root, "leak.ts"), `export const token = "${fakeToken()}";\n`);
    writeFileSync(join(root, ".secretlintignore"), "leak.ts\n");
    git(root, ["add", "leak.ts", ".secretlintignore", ".gitignore", ".secretlintrc.json"]);
    const result = git(root, ["commit", "--quiet", "-m", "leak"]);
    expect(result.status).not.toBe(0);
    expect(result.output).toMatch(/commit\/secrets: /);
    expect(result.output).toContain("leak.ts");
    expect(git(root, ["rev-parse", "--verify", "HEAD"]).status).not.toBe(0);
  }, 30_000);

  test("blocks a token in the commit message, naming the message", () => {
    const root = repo();
    writeFileSync(join(root, "a.ts"), "export const a = 1;\n");
    git(root, ["add", "a.ts", ".gitignore", ".secretlintrc.json"]);
    const result = git(root, ["commit", "--quiet", "-m", "Add a probe note", "-m", `Debug credential: ${fakeToken()}`]);
    expect(result.status).not.toBe(0);
    expect(result.output).toMatch(/commit\/secrets: /);
    expect(result.output).toMatch(/message/);
    expect(git(root, ["rev-parse", "--verify", "HEAD"]).status).not.toBe(0);
  }, 30_000);

  test("blocks a commit whose author and committer address is not the contact address", () => {
    const root = repo({ email: ["someone", "example.org"].join("@") });
    const result = commit(root, { "a.ts": "export const a = 1;\n" });
    expect(result.status).not.toBe(0);
    expect(result.output).toMatch(/commit\/identity: the author address/);
    expect(result.output).toMatch(/commit\/identity: the committer address/);
  }, 30_000);

  test("fails clearly without node_modules and downloads nothing", () => {
    const root = repo({ modules: false });
    const result = commit(root, { "a.ts": "export const a = 1;\n" });
    expect(result.status).not.toBe(0);
    expect(result.output).toMatch(/commit\/setup: .* is missing; run npm ci/);
    expect(result.output).not.toMatch(/npm (warn|notice)|will be installed/);
    expect(existsSync(join(root, "node_modules"))).toBe(false);
  }, 30_000);

  test("blocks a token in a symlink entry turned into a file", () => {
    const root = repo();
    const blob = (text: string) =>
      spawnSync("git", ["hash-object", "-w", "--stdin"], {
        cwd: root,
        env,
        input: text,
        encoding: "utf8",
      }).stdout.trim();
    git(root, ["update-index", "--add", "--cacheinfo", `120000,${blob("target")},notes.txt`]);
    git(root, ["add", ".gitignore", ".secretlintrc.json"]);
    expect(git(root, ["commit", "--quiet", "-m", "link"]).status).toBe(0);
    git(root, ["update-index", "--cacheinfo", `100644,${blob(`${fakeToken()}\n`)},notes.txt`]);
    expect(git(root, ["diff", "--cached", "--name-status"]).output).toMatch(/^T\tnotes\.txt/);
    const result = git(root, ["commit", "--quiet", "-m", "file"]);
    expect(result.status).not.toBe(0);
    expect(result.output).toMatch(/commit\/secrets: /);
  }, 30_000);

  test("blocks a merge commit made with another address", () => {
    const root = repo();
    expect(commit(root, { "a.ts": "export const a = 1;\n", ".gitignore": "node_modules\n" }).status).toBe(0);
    git(root, ["switch", "--quiet", "-c", "side"]);
    expect(commit(root, { "b.ts": "export const b = 1;\n" }).status).toBe(0);
    git(root, ["switch", "--quiet", "-"]);
    expect(commit(root, { "c.ts": "export const c = 1;\n" }).status).toBe(0);
    const stranger = ["someone", "example.org"].join("@");
    const result = spawnSync("git", ["merge", "--no-ff", "-m", "merge", "side"], {
      cwd: root,
      env: { ...env, GIT_AUTHOR_EMAIL: stranger, GIT_COMMITTER_EMAIL: stranger },
      encoding: "utf8",
    });
    expect(result.status).not.toBe(0);
    expect(`${result.stdout}${result.stderr}`).toMatch(/commit\/identity: the committer address/);
    expect(git(root, ["rev-list", "--count", "--merges", "HEAD"]).output.trim()).toBe("0");
  }, 30_000);

  test("blocks a staged phone number or second address with check-clean's rules", () => {
    const root = repo();
    const phone = ["0412", "345", "678"].join(" ");
    const result = commit(root, {
      "a.ts": `export const a = "${phone}";\n`,
      "b.md": `${["referee", "example.org"].join("@")}\n`,
      ".gitignore": "node_modules\n",
    });
    expect(result.status).not.toBe(0);
    expect(result.output).toMatch(/clean\/phone: a\.ts:1: /);
    expect(result.output).toMatch(/clean\/email: b\.md:1: /);
  }, 30_000);

  test("passes a merge commit made under the contact address", () => {
    const root = repo();
    expect(commit(root, { "a.ts": "export const a = 1;\n", ".gitignore": "node_modules\n" }).status).toBe(0);
    git(root, ["switch", "--quiet", "-c", "side"]);
    expect(commit(root, { "b.ts": "export const b = 1;\n" }).status).toBe(0);
    git(root, ["switch", "--quiet", "-"]);
    expect(commit(root, { "c.ts": "export const c = 1;\n" }).status).toBe(0);
    expect(git(root, ["merge", "--no-ff", "--quiet", "-m", "Merge side", "side"]).status).toBe(0);
    expect(git(root, ["rev-list", "--count", "--merges", "HEAD"]).output.trim()).toBe("1");
  }, 30_000);

  test.each([
    ["a phone number", `Ring ${["0412", "345", "678"].join(" ")}`, /clean\/phone: commit message:3: /],
    ["a second address", `Ask ${["referee", "example.org"].join(" [at] ")}`, /clean\/email: commit message:3: /],
    [
      "the Claude co-author trailer",
      `Co-Authored-By: Claude Opus 5.5 <${["noreply", "anthropic.com"].join("@")}>`,
      /clean\/email: commit message:3: /,
    ],
  ])(
    "blocks a commit message that holds %s",
    (_name, line, rule) => {
      const root = repo();
      writeFileSync(join(root, "a.ts"), "export const a = 1;\n");
      git(root, ["add", "a.ts", ".gitignore", ".secretlintrc.json"]);
      const result = git(root, ["commit", "--quiet", "-m", "Add a", "-m", line]);
      expect(result.status).not.toBe(0);
      expect(result.output).toMatch(rule);
      expect(git(root, ["rev-parse", "--verify", "HEAD"]).status).not.toBe(0);
    },
    30_000,
  );

  test("passes a commit message with no number and no address", () => {
    const root = repo();
    writeFileSync(join(root, "a.ts"), "export const a = 1;\n");
    git(root, ["add", "a.ts", ".gitignore", ".secretlintrc.json"]);
    const result = git(root, ["commit", "--quiet", "-m", "Add a", "-m", "Version 16.4.6, 1440x900."]);
    expect(result).toEqual({ status: 0, output: "" });
  }, 30_000);

  test("passes a clean commit", () => {
    const root = repo();
    const result = commit(root, { "a.ts": "export const a = 1;\n", ".gitignore": "node_modules\n" });
    expect(result).toEqual({ status: 0, output: "" });
  }, 30_000);
});

describe("commit-msg hook and git's message cleanup", () => {
  const phone = ["0412", "345", "678"].join(" ");
  const second = ["referee", "example.org"].join("@");

  function staged(root: string): void {
    writeFileSync(join(root, "a.ts"), "export const a = 1;\n");
    git(root, ["add", "a.ts", ".gitignore", ".secretlintrc.json"]);
  }

  test("passes an amend that keeps the message, whatever git's template comments hold", () => {
    const root = repo();
    staged(root);
    expect(git(root, ["commit", "--quiet", "-m", "Add a probe note"]).status).toBe(0);
    const amend = git(root, ["commit", "--quiet", "--amend", "--date=2026-11-30T12:34:56+1000"], {
      GIT_EDITOR: "true",
    });
    expect(amend.status).toBe(0);
  }, 30_000);

  test("passes git commit -v, ignoring comment lines and everything below the scissors line", () => {
    const root = repo();
    staged(root);
    const result = git(root, ["commit", "--quiet", "-v"], editor(root, `Add a\n# Ring ${phone}\n`, `Ring ${phone}\n`));
    expect(result.status).toBe(0);
    expect(git(root, ["log", "-1", "--format=%B"]).output.trim()).toBe("Add a");
  }, 30_000);

  test("passes git merge --no-ff --edit", () => {
    const root = repo();
    expect(commit(root, { "a.ts": "export const a = 1;\n", ".gitignore": "node_modules\n" }).status).toBe(0);
    git(root, ["switch", "--quiet", "-c", "side"]);
    expect(commit(root, { "b.ts": "export const b = 1;\n" }).status).toBe(0);
    git(root, ["switch", "--quiet", "-"]);
    expect(commit(root, { "c.ts": "export const c = 1;\n" }).status).toBe(0);
    expect(git(root, ["merge", "--quiet", "--no-ff", "--edit", "side"], { GIT_EDITOR: "true" }).status).toBe(0);
  }, 30_000);

  test.each([
    ["a phone number", `Ring ${phone}`, /clean\/phone: commit message:3: /],
    ["a second address", `Ask ${second}`, /clean\/email: commit message:3: /],
  ])(
    "blocks %s on a non-comment line of an edited message",
    (_name, line, rule) => {
      const root = repo();
      staged(root);
      const result = git(root, ["commit", "--quiet", "-v"], editor(root, `Add a\n\n${line}\n`));
      expect(result.status).not.toBe(0);
      expect(result.output).toMatch(rule);
    },
    30_000,
  );

  test("reads the comment character from core.commentChar", () => {
    const root = repo();
    staged(root);
    git(root, ["config", "core.commentChar", ";"]);
    const passed = git(root, ["commit", "--quiet"], editor(root, `Add a\n; Ring ${phone}\n`));
    expect(passed.status).toBe(0);
    writeFileSync(join(root, "a.ts"), "export const a = 2;\n");
    git(root, ["add", "a.ts"]);
    const blocked = git(root, ["commit", "--quiet"], editor(root, `Add a\n# Ring ${phone}\n`));
    expect(blocked.status).not.toBe(0);
    expect(blocked.output).toMatch(/clean\/phone: commit message:2: /);
  }, 30_000);
});
