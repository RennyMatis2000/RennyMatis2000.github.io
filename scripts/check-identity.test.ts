import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { publicContactEmail } from "./check-clean.ts";
import { checkCommits, commitRange } from "./check-identity.ts";

const contact = publicContactEmail;
const stranger = ["someone", "example.org"].join("@");
const roots: string[] = [];

const clean: NodeJS.ProcessEnv = {
  ...process.env,
  ...Object.fromEntries(Object.keys(process.env).flatMap((key) => (key.startsWith("GIT_") ? [[key, undefined]] : []))),
};

function git(root: string, args: readonly string[], env: NodeJS.ProcessEnv = clean): string {
  const result = spawnSync("git", args, { cwd: root, env, encoding: "utf8" });
  if (result.status !== 0) throw new Error(`git ${args.join(" ")}: ${result.stderr}`);
  return result.stdout.trim();
}

function as(email: string): NodeJS.ProcessEnv {
  return { ...clean, GIT_AUTHOR_EMAIL: email, GIT_COMMITTER_EMAIL: email };
}

function repo(): string {
  const root = mkdtempSync(join(tmpdir(), "check-identity-"));
  roots.push(root);
  git(root, ["init", "--quiet", "--initial-branch=main"]);
  git(root, ["config", "user.name", "Fixture Author"]);
  git(root, ["config", "user.email", contact]);
  git(root, ["config", "core.hooksPath", "no-hooks"]);
  git(root, ["commit", "--quiet", "--allow-empty", "-m", "base"]);
  git(root, ["switch", "--quiet", "-c", "feature"]);
  return root;
}

function change(root: string, name: string, env?: NodeJS.ProcessEnv): string {
  writeFileSync(join(root, name), `${name}\n`);
  git(root, ["add", name]);
  git(root, ["commit", "--quiet", "-m", name], env);
  return git(root, ["rev-parse", "HEAD"]);
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("check-identity", () => {
  test("passes a branch whose commits all use the contact address", () => {
    const root = repo();
    change(root, "a.txt");
    expect(checkCommits(root)).toEqual([]);
  });

  test("fails a merge commit made with another address, naming the commit", () => {
    const root = repo();
    change(root, "a.txt");
    git(root, ["switch", "--quiet", "-c", "side", "main"]);
    change(root, "b.txt");
    git(root, ["switch", "--quiet", "feature"]);
    git(root, ["merge", "--quiet", "--no-ff", "-m", "merge", "side"], as(stranger));
    const sha = git(root, ["rev-parse", "HEAD"]).slice(0, 12);
    expect(checkCommits(root)).toEqual([
      `commit/identity: ${sha}: the author address must be the contact address`,
      `commit/identity: ${sha}: the committer address must be the contact address`,
    ]);
  });

  const webFlow: NodeJS.ProcessEnv = {
    ...clean,
    GIT_COMMITTER_NAME: "GitHub",
    GIT_COMMITTER_EMAIL: ["noreply", "github.com"].join("@"),
  };

  function webMerge(root: string, env: NodeJS.ProcessEnv): string {
    change(root, "a.txt");
    git(root, ["switch", "--quiet", "-c", "side", "main"]);
    change(root, "b.txt");
    git(root, ["switch", "--quiet", "feature"]);
    git(root, ["merge", "--quiet", "--no-ff", "-m", "merge", "side"], env);
    return git(root, ["rev-parse", "HEAD"]).slice(0, 12);
  }

  test("passes a merge commit that GitHub committed for the contact address", () => {
    const root = repo();
    webMerge(root, webFlow);
    expect(checkCommits(root)).toEqual([]);
  });

  test("passes a GitHub merge commit authored under another address, while a local merge under it fails", () => {
    const root = repo();
    webMerge(root, { ...webFlow, GIT_AUTHOR_EMAIL: stranger });
    expect(checkCommits(root)).toEqual([]);
    git(root, ["switch", "--quiet", "-c", "local", "main"]);
    change(root, "c.txt");
    git(root, ["merge", "--quiet", "--no-ff", "-m", "local merge", "feature"], as(stranger));
    const sha = git(root, ["rev-parse", "HEAD"]).slice(0, 12);
    expect(checkCommits(root)).toEqual([
      `commit/identity: ${sha}: the author address must be the contact address`,
      `commit/identity: ${sha}: the committer address must be the contact address`,
    ]);
  });

  test("still scans the author name on a GitHub merge commit", () => {
    const root = repo();
    const sha = webMerge(root, { ...webFlow, GIT_AUTHOR_EMAIL: stranger, GIT_AUTHOR_NAME: `Someone ${stranger}` });
    expect(checkCommits(root)).toEqual([
      `clean/email: ${sha} author name:1: the only email address allowed is the contact address`,
    ]);
  });

  test("fails a single-parent commit with GitHub as committer", () => {
    const root = repo();
    const sha = change(root, "a.txt", webFlow).slice(0, 12);
    expect(checkCommits(root)).toEqual([`commit/identity: ${sha}: the committer address must be the contact address`]);
  });

  test("fails a merge commit with the GitHub address under another committer name", () => {
    const root = repo();
    const sha = webMerge(root, { ...webFlow, GIT_COMMITTER_NAME: "Someone" });
    expect(checkCommits(root)).toEqual([`commit/identity: ${sha}: the committer address must be the contact address`]);
  });

  const botAddress = (user: string) => [user, "users.noreply.github.com"].join("@");
  const dependabot: NodeJS.ProcessEnv = {
    ...webFlow,
    GIT_AUTHOR_NAME: "dependabot[bot]",
    GIT_AUTHOR_EMAIL: botAddress(`${["4969", "9333"].join("")}+dependabot[bot]`),
  };

  test("passes a commit Dependabot authored and GitHub committed", () => {
    const root = repo();
    change(root, "a.txt", dependabot);
    expect(checkCommits(root)).toEqual([]);
  });

  test.each([
    ["another author name", { GIT_AUTHOR_NAME: "Someone" }, ["author", "committer"]],
    ["another committer name", { GIT_COMMITTER_NAME: "Someone" }, ["author", "committer"]],
    ["another committer address", { GIT_COMMITTER_EMAIL: stranger }, ["author", "committer"]],
    ["another bot's address", { GIT_AUTHOR_EMAIL: botAddress("123+renovate[bot]") }, ["author", "committer"]],
    ["another user ID", { GIT_AUTHOR_EMAIL: botAddress("123+dependabot[bot]") }, ["author", "committer"]],
    [
      "a phone number as its user ID",
      { GIT_AUTHOR_EMAIL: botAddress(`${["0412", "345", "678"].join("")}+dependabot[bot]`) },
      ["author", "committer"],
    ],
    [
      "the contact address as committer",
      { GIT_COMMITTER_NAME: "Fixture Author", GIT_COMMITTER_EMAIL: contact },
      ["author"],
    ],
  ])("fails Dependabot's address with %s", (_name, override, roles) => {
    const root = repo();
    const sha = change(root, "a.txt", { ...dependabot, ...override }).slice(0, 12);
    expect(checkCommits(root)).toEqual(
      roles.map((role) => `commit/identity: ${sha}: the ${role} address must be the contact address`),
    );
  });

  test.each([
    ["cherry-pick", (root: string, side: string) => git(root, ["cherry-pick", side], as(stranger))],
    ["revert", (root: string, _side: string, own: string) => git(root, ["revert", "--no-edit", own], as(stranger))],
  ])("fails a commit made by %s with another committer", (_name, act) => {
    const root = repo();
    git(root, ["switch", "--quiet", "-c", "side", "main"]);
    const side = change(root, "b.txt");
    git(root, ["switch", "--quiet", "feature"]);
    const own = change(root, "a.txt");
    act(root, side, own);
    expect(checkCommits(root)).toContainEqual(expect.stringMatching(/the committer address must be/));
  });

  test("fails a rebase run with another committer", () => {
    const root = repo();
    change(root, "a.txt");
    git(root, ["switch", "--quiet", "main"]);
    change(root, "m.txt");
    git(root, ["switch", "--quiet", "feature"]);
    git(root, ["rebase", "--quiet", "main"], as(stranger));
    expect(checkCommits(root)).toEqual([expect.stringMatching(/the committer address must be/)]);
  });

  test("checks only the given range when CI passes the base and head", () => {
    const root = repo();
    const base = change(root, "a.txt", as(stranger));
    const head = change(root, "b.txt");
    expect(checkCommits(root, base, head)).toEqual([]);
    expect(checkCommits(root)).toHaveLength(2);
  });

  test("fails when there is no base to compare with", () => {
    const root = repo();
    git(root, ["branch", "--quiet", "-D", "main"]);
    expect(checkCommits(root)).toEqual([expect.stringMatching(/^commit\/identity: no base/)]);
  });

  test("checks only the commits main lacks when the base is all zeros, as on a new branch's first push", () => {
    const root = repo();
    git(root, ["switch", "--quiet", "main"]);
    git(root, ["commit", "--quiet", "--allow-empty", "-m", "merge on main"], as(stranger));
    git(root, ["switch", "--quiet", "-c", "next"]);
    change(root, "a.txt");
    const zeros = "0".repeat(40);
    expect(commitRange(root, zeros, "HEAD")).toEqual({ revisions: ["main..HEAD"] });
    expect(checkCommits(root, zeros, "HEAD")).toEqual([]);
    git(root, ["update-ref", "refs/remotes/origin/main", "main"]);
    git(root, ["branch", "--quiet", "-D", "main"]);
    expect(commitRange(root, zeros, "HEAD")).toEqual({ revisions: ["origin/main..HEAD"] });
    expect(checkCommits(root, zeros, "HEAD")).toEqual([]);
    git(root, ["commit", "--quiet", "--allow-empty", "-m", "stranger"], as(stranger));
    expect(checkCommits(root, zeros, "HEAD")).toHaveLength(2);
  });

  test("checks the whole history when the base is all zeros and there is no main to compare with", () => {
    const root = repo();
    git(root, ["commit", "--quiet", "--allow-empty", "-m", "stranger"], as(stranger));
    git(root, ["branch", "--quiet", "-D", "main"]);
    expect(commitRange(root, "0".repeat(40), "HEAD")).toEqual({ revisions: ["HEAD"] });
    expect(checkCommits(root, "0".repeat(40), "HEAD")).toHaveLength(2);
  });

  test("checks the whole history when the given base is not a commit in the clone", () => {
    const root = repo();
    git(root, ["commit", "--quiet", "--allow-empty", "-m", "stranger"], as(stranger));
    change(root, "a.txt");
    expect(commitRange(root, "f".repeat(40), "HEAD")).toEqual({
      revisions: ["HEAD"],
      note: expect.stringMatching(/the whole history from the root is checked$/),
    });
    expect(checkCommits(root, "f".repeat(40), "HEAD")).toHaveLength(2);
  });

  test("fails an author or committer name that holds a phone number or a second address", () => {
    const root = repo();
    const name = `Fixture Author, ${stranger}, ${["0412", "345", "678"].join(" ")}`;
    const sha = change(root, "a.txt", { ...clean, GIT_AUTHOR_NAME: name, GIT_COMMITTER_NAME: name });
    const short = sha.slice(0, 12);
    expect(checkCommits(root).sort()).toEqual([
      `clean/email: ${short} author name:1: the only email address allowed is the contact address`,
      `clean/email: ${short} committer name:1: the only email address allowed is the contact address`,
      `clean/phone: ${short} author name:1: a phone number may not enter the repo`,
      `clean/phone: ${short} committer name:1: a phone number may not enter the repo`,
    ]);
  });

  test("passes a name that is only a name, or the contact address", () => {
    const root = repo();
    change(root, "a.txt", { ...clean, GIT_AUTHOR_NAME: "Fixture Author", GIT_COMMITTER_NAME: contact });
    expect(checkCommits(root)).toEqual([]);
  });
});
