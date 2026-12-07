import { spawnSync } from "node:child_process";
import { publicContactEmail, scanText } from "./check-clean.ts";

const contactAddress = publicContactEmail.toLowerCase();
const baseBranches = ["main", "origin/main"];

export function git(
  repo: string,
  args: readonly string[],
  input?: string | Buffer,
): { readonly ok: boolean; readonly out: Buffer; readonly absent: boolean } {
  const result = spawnSync("git", args, { cwd: repo, input, maxBuffer: 1024 * 1024 * 1024 });
  return {
    ok: result.status === 0 && result.error === undefined,
    out: result.stdout ?? Buffer.alloc(0),
    absent: result.status === 1 && result.error === undefined && result.stderr.length === 0,
  };
}

const webFlowAddress = ["noreply", "github.com"].join("@");

const dependabotId = ["4969", "9333"].join("");
const dependabotAddress = [`${dependabotId}+dependabot[bot]`, "users.noreply.github.com"].join("@");

type Identity = {
  readonly author: string;
  readonly authorName: string;
  readonly committer: string;
  readonly committerName: string;
};

function isGitHubCommitter({ committer, committerName }: Identity): boolean {
  return committer.toLowerCase() === webFlowAddress && committerName === "GitHub";
}

function isWebFlowMerge(identity: Identity, parents: string): boolean {
  return isGitHubCommitter(identity) && parents.trim().split(" ").length > 1;
}

function isDependabotCommit(identity: Identity): boolean {
  return (
    isGitHubCommitter(identity) &&
    identity.author.toLowerCase() === dependabotAddress &&
    identity.authorName === "dependabot[bot]"
  );
}

const given = (value: string | undefined): value is string => value !== undefined && value !== "";

function resolveCommit(repo: string, rev: string): "found" | "absent" | "failed" {
  const result = git(repo, ["rev-parse", "--verify", "--quiet", "--end-of-options", `${rev}^{commit}`]);
  if (result.ok) return "found";
  return result.absent ? "absent" : "failed";
}

export type Range = { readonly revisions: readonly string[]; readonly note?: string } | { readonly problem: string };

export function commitRange(repo: string, base?: string, head?: string): Range {
  const tip = given(head) ? head : "HEAD";
  const tipStatus = resolveCommit(repo, tip);
  if (tipStatus === "failed") return { problem: `git rev-parse ${tip} failed` };
  if (tipStatus === "absent") return { problem: `${tip} is not a commit in this checkout` };
  const newBranch = given(base) && /^0+$/.test(base);
  for (const candidate of given(base) && !newBranch ? [base] : baseBranches) {
    const status = resolveCommit(repo, candidate);
    if (status === "failed") return { problem: `git rev-parse ${candidate} failed` };
    if (status === "found") return { revisions: [`${candidate}..${tip}`] };
  }
  if (newBranch) return { revisions: [tip] };
  if (given(base)) {
    return {
      revisions: [tip],
      note: `CHECK_RANGE_BASE ${base} is not a commit in this clone, so the whole history from the root is checked`,
    };
  }
  return { problem: "no base to compare with; fetch main or set CHECK_RANGE_BASE" };
}

export function checkCommits(repo: string, base?: string, head?: string): string[] {
  return checkCommitRange(repo, commitRange(repo, base, head));
}

function checkCommitRange(repo: string, range: Range): string[] {
  if ("problem" in range) return [`commit/identity: ${range.problem}`];
  const log = git(repo, ["log", "-z", "--format=%H%x00%ae%x00%ce%x00%an%x00%cn%x00%P", ...range.revisions]);
  if (!log.ok) return [`commit/identity: git log ${range.revisions.join(" ")} failed`];
  const fields = log.out.toString("utf8").split("\0");
  const problems: string[] = [];
  for (let index = 0; index + 5 < fields.length; index += 6) {
    const [sha = "", author = "", committer = "", authorName = "", committerName = "", parents = ""] = fields.slice(
      index,
      index + 6,
    );
    const short = sha.trim().slice(0, 12);
    const identity = { author, authorName, committer, committerName };
    const webMerge = isWebFlowMerge(identity, parents);
    const dependabot = isDependabotCommit(identity);
    for (const [role, address] of [
      ["author", author],
      ["committer", committer],
    ]) {
      if (dependabot || (role === "committer" && webMerge)) continue;
      if ((address ?? "").toLowerCase() !== contactAddress) {
        problems.push(`commit/identity: ${short}: the ${role ?? ""} address must be the contact address`);
      }
    }
    for (const [role, name] of [
      ["author", authorName],
      ["committer", committerName],
    ]) {
      problems.push(...scanText("COMMIT_NAME", name ?? "", `${short} ${role ?? ""} name`));
    }
  }
  return problems;
}

export function runRangeCheck(name: string, check: (repo: string, range: Range) => string[]): void {
  const { CHECK_RANGE_BASE: base, CHECK_RANGE_HEAD: head } = process.env;
  const range = commitRange(process.cwd(), base, head);
  if ("note" in range && range.note !== undefined) process.stdout.write(`${name}: ${range.note}\n`);
  const problems = check(process.cwd(), range);
  for (const problem of problems) process.stderr.write(`${problem}\n`);
  if (problems.length > 0) process.exitCode = 1;
  else process.stdout.write(`${name}: ok\n`);
}

if (import.meta.main) runRangeCheck("check-identity", checkCommitRange);
