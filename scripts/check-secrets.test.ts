import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, test } from "vitest";
import { publicContactEmail } from "./check-clean.ts";
import { checkSecrets } from "./check-secrets.ts";

const project = fileURLToPath(new URL("..", import.meta.url));
const contact = publicContactEmail;
const roots: string[] = [];

function fakeToken(): string {
  const alphabet = [97, 65, 48].flatMap((start) =>
    Array.from({ length: start === 48 ? 10 : 26 }, (_, i) => String.fromCharCode(start + i)),
  );
  return `ghp_${Array.from({ length: 36 }, (_, i) => alphabet[(i * 7 + 3) % alphabet.length]).join("")}`;
}

function git(root: string, args: readonly string[]): void {
  execFileSync("git", args, { cwd: root, stdio: "ignore" });
}

function repo(files: Readonly<Record<string, string>>): string {
  const root = mkdtempSync(join(tmpdir(), "check-secrets-"));
  roots.push(root);
  git(root, ["init", "--quiet", "--initial-branch=main"]);
  git(root, ["config", "user.name", "Fixture Author"]);
  git(root, ["config", "user.email", contact]);
  git(root, ["config", "core.hooksPath", "no-hooks"]);
  copyFileSync(join(project, ".secretlintrc.json"), join(root, ".secretlintrc.json"));
  symlinkSync(join(project, "node_modules"), join(root, "node_modules"), "junction");
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

afterEach(() => {
  for (const root of roots.splice(0)) {
    const link = join(root, "node_modules");
    if (existsSync(link) && lstatSync(link).isSymbolicLink()) unlinkSync(link);
    rmSync(root, { recursive: true, force: true });
  }
});

const ignoreAll = "node_modules/\n.next/\nout/\n.env*\n";

describe("check-secrets", () => {
  test("fails a tracked file that the repo's own .gitignore matches, naming its rule and path", () => {
    const root = repo({ ".gitignore": ignoreAll, ".env.example": `GITHUB_TOKEN=${fakeToken()}\n` });
    git(root, ["add", ".gitignore", ".secretlintrc.json"]);
    git(root, ["add", "-f", ".env.example"]);
    git(root, ["commit", "--quiet", "-m", "Add a template"]);
    const problems = checkSecrets(root);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/^commit\/secrets: /);
    expect(problems[0]).toContain(".env.example");
  }, 60_000);

  test("fails an untracked file that no ignore rule matches, naming its rule and path", () => {
    const root = repo({ ".gitignore": ignoreAll, "ui/token.txt": `${fakeToken()}\n` });
    const problems = checkSecrets(root);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/^commit\/secrets: /);
    expect(problems[0]).toContain("token.txt");
  }, 60_000);

  test("refuses a .secretlintignore, which would exempt a path from the scan", () => {
    const root = repo({ ".gitignore": ignoreAll, ".secretlintignore": "leak.ts\n", "leak.ts": `${fakeToken()}\n` });
    expect(checkSecrets(root)).toEqual([
      "commit/secrets: .secretlintignore: a .secretlintignore file would exempt a path from the secret scan; delete it",
    ]);
  }, 60_000);

  test("passes a clean tree with node_modules, .next and out present", () => {
    const root = repo({
      ".gitignore": ignoreAll,
      "app/page.tsx": "export default function Page() {\n  return null;\n}\n",
      ".next/build-manifest.json": "{}\n",
      "out/index.html": "<!doctype html>\n",
    });
    git(root, ["add", ".gitignore", ".secretlintrc.json", "app/page.tsx"]);
    git(root, ["commit", "--quiet", "-m", "Add a page"]);
    expect(checkSecrets(root)).toEqual([]);
  }, 60_000);
});
