import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const workflowFolder = ".github/workflows";
const actionFolder = ".github/actions";
const workflowFile = /\.ya?ml$/;
const actionFile = /^action\.ya?ml$/;
const usesLine = /^\s*(?:-\s+)?uses:\s*(.*)$/;
const commitSha = /^[0-9a-f]{40}$/;
const tagComment = /^#\s*v?\d+\.\d+\.\d+\S*$/;
const permissionsLine = /^(\s*)permissions:\s*(.*)$/;
const scopeLine = /^\s*([\w-]+)\s*:\s*(.*)$/;
const jobsLine = /^jobs:\s*(?:#.*)?$/;
const jobLine = /^ {2}(["']?)([\w-]+)\1\s*:/;
const topLevelKey = /^[^\s#]/;
const keyLine = /^(\s*)(?:-\s+)?([\w-]+)\s*:\s*(.*)$/;
const runLine = /^\s*(?:-\s+)?run\s*:/;
const pagesDeployJob = "deploy";
const pagesDeployScopes = new Set(["pages", "id-token"]);
const pagesEnvironment = "github-pages";
const mainPushConditions = ["github.event_name == 'push'", "github.ref == 'refs/heads/main'"];

type Grant = { scope: string; access: string; line: number };
type Job = { id: string; start: number; end: number };

function listWorkflows(root: string): string[] {
  const dir = join(root, workflowFolder);
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && workflowFile.test(entry.name))
    .map((entry) => `${workflowFolder}/${entry.name}`)
    .sort();
}

function listActions(root: string, folder = actionFolder): string[] {
  const dir = join(root, folder);
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) => {
      const path = `${folder}/${entry.name}`;
      if (entry.isDirectory()) return listActions(root, path);
      return entry.isFile() && actionFile.test(entry.name) ? [path] : [];
    })
    .sort();
}

function readLines(root: string, file: string): string[] {
  return readFileSync(join(root, file), "utf8").split(/\r?\n/);
}

function plainValue(value: string): string {
  const bare = value.replace(/(^|\s)#.*$/, "").trim();
  return /^(["'])(.*)\1$/.exec(bare)?.[2] ?? bare;
}

function splitUses(value: string): { target: string; comment: string } {
  const quoted = /^(["'])(.*?)\1(.*)$/.exec(value);
  if (quoted) return { target: quoted[2] ?? "", comment: (quoted[3] ?? "").trim() };
  const plain = /^(\S*)(.*)$/.exec(value);
  return { target: plain?.[1] ?? "", comment: (plain?.[2] ?? "").trim() };
}

function checkUses(file: string, line: number, value: string): string[] {
  const { target, comment } = splitUses(value);
  if (target.startsWith("./")) return [];
  const at = target.lastIndexOf("@");
  const ref = at < 0 ? "" : target.slice(at + 1);
  if (!commitSha.test(ref)) {
    return [`workflows/pin: ${file}:${line}: uses ${target} is not pinned to a full 40-character commit SHA`];
  }
  if (!tagComment.test(comment)) {
    return [`workflows/tag: ${file}:${line}: uses ${target} has no trailing release tag comment, as in # v5.1.0`];
  }
  return [];
}

function usesProblems(file: string, lines: string[]): string[] {
  return lines.flatMap((line, index) => {
    const value = usesLine.exec(line)?.[1];
    return value === undefined ? [] : checkUses(file, index + 1, value);
  });
}

function scopeGrant(text: string, line: number): Grant[] {
  const match = scopeLine.exec(text);
  return match ? [{ scope: match[1] ?? "", access: plainValue(match[2] ?? ""), line }] : [];
}

function grantsAt(lines: string[], index: number, indent: number, value: string): Grant[] {
  const line = index + 1;
  if (value.startsWith("{")) {
    return value
      .replace(/^\{|\}$/g, "")
      .split(",")
      .flatMap((pair) => scopeGrant(pair, line));
  }
  if (value !== "") return [{ scope: "", access: value, line }];
  const grants: Grant[] = [];
  for (let next = index + 1; next < lines.length; next += 1) {
    const text = lines[next] ?? "";
    if (text.trim() === "" || text.trim().startsWith("#")) continue;
    if (text.length - text.trimStart().length <= indent) break;
    grants.push(...scopeGrant(text, next + 1));
  }
  return grants;
}

function describeGrant(grant: Grant): string {
  return grant.scope === "" ? grant.access : `${grant.scope}: ${grant.access}`;
}

function jobAtEachLine(lines: string[]): (Job | undefined)[] {
  const jobs: (Job | undefined)[] = [];
  let inJobs = false;
  let job: Job | undefined;
  lines.forEach((line, index) => {
    const id = jobLine.exec(line)?.[2];
    if (topLevelKey.test(line)) {
      if (job) job.end = index;
      inJobs = jobsLine.test(line);
      job = undefined;
    } else if (inJobs && id !== undefined) {
      if (job) job.end = index;
      job = { id, start: index, end: lines.length };
    }
    jobs.push(job);
  });
  return jobs;
}

function jobKeys(lines: string[], job: Job): { key: string; value: string; index: number }[] {
  const body = lines.slice(job.start + 1, job.end);
  const first = body.find((text) => text.trim() !== "" && !text.trim().startsWith("#"));
  const indent = first === undefined ? -1 : first.length - first.trimStart().length;
  return body.flatMap((text, offset) => {
    const match = keyLine.exec(text);
    if (!match || (match[1]?.length ?? 0) !== indent || text.trimStart().startsWith("-")) return [];
    return [{ key: match[2] ?? "", value: plainValue(match[3] ?? ""), index: job.start + 1 + offset }];
  });
}

function hasPagesEnvironment(lines: string[], job: Job): boolean {
  return jobKeys(lines, job).some(({ key, value, index }) => {
    if (key !== "environment" || value !== "") return false;
    const indent = (lines[index] ?? "").length - (lines[index] ?? "").trimStart().length;
    for (let next = index + 1; next < job.end; next += 1) {
      const text = lines[next] ?? "";
      if (text.trim() === "" || text.trim().startsWith("#")) continue;
      if (text.length - text.trimStart().length <= indent) break;
      const match = keyLine.exec(text);
      if (match?.[2] === "name" && plainValue(match[3] ?? "") === pagesEnvironment) return true;
    }
    return false;
  });
}

function runsOnlyOnMainPush(lines: string[], job: Job): boolean {
  return jobKeys(lines, job).some(
    ({ key, value }) => key === "if" && mainPushConditions.every((condition) => value.includes(condition)),
  );
}

function runsProjectCode(lines: string[], job: Job): boolean {
  return lines.slice(job.start + 1, job.end).some((text) => {
    if (runLine.test(text)) return true;
    const value = usesLine.exec(text)?.[1];
    return value !== undefined && splitUses(value).target.startsWith("./");
  });
}

function pagesDeployMisses(lines: string[], job: Job | undefined): string[] {
  if (!job) return ["is not a job the check can place under the top-level jobs:"];
  const misses: string[] = [];
  if (job.id !== pagesDeployJob) misses.push(`has the id ${job.id}, not ${pagesDeployJob}`);
  if (!hasPagesEnvironment(lines, job)) misses.push(`declares no environment: with name: ${pagesEnvironment}`);
  if (!runsOnlyOnMainPush(lines, job)) {
    misses.push(`has no if: limiting it to a push to main (${mainPushConditions.join(" && ")})`);
  }
  if (runsProjectCode(lines, job))
    misses.push("has a run: step or a local ./ action, so project code would hold the token");
  return misses;
}

function permissionsProblems(file: string, lines: string[]): string[] {
  const problems: string[] = [];
  if (!lines.some((line) => permissionsLine.exec(line)?.[1] === "")) {
    problems.push(`workflows/permissions: ${file}:1: the workflow has no top-level permissions: block`);
  }
  const jobs = jobAtEachLine(lines);
  lines.forEach((line, index) => {
    const match = permissionsLine.exec(line);
    if (!match) return;
    const indent = match[1]?.length ?? 0;
    for (const grant of grantsAt(lines, index, indent, plainValue(match[2] ?? ""))) {
      if (grant.access !== "write" && grant.access !== "write-all") continue;
      if (indent === 0) {
        problems.push(
          `workflows/permissions: ${file}:${grant.line}: the top-level permissions grant ${describeGrant(grant)}; keep them read-only`,
        );
      } else if (grant.access !== "write" || !pagesDeployScopes.has(grant.scope)) {
        problems.push(
          `workflows/permissions: ${file}:${grant.line}: job ${jobs[index]?.id ?? "(none)"} grants ${describeGrant(grant)}; only the deploy job may widen, and only to pages: write and id-token: write`,
        );
      } else {
        const misses = pagesDeployMisses(lines, jobs[index]);
        if (misses.length > 0) {
          problems.push(
            `workflows/permissions: ${file}:${grant.line}: job ${jobs[index]?.id ?? "(none)"} grants ${describeGrant(grant)}, which only the Pages deploy job may; it ${misses.join("; it ")}`,
          );
        }
      }
    }
  });
  return problems;
}

export function checkWorkflows(root: string): string[] {
  const workflows = listWorkflows(root).flatMap((file) => {
    const lines = readLines(root, file);
    return [...permissionsProblems(file, lines), ...usesProblems(file, lines)];
  });
  const actions = listActions(root).flatMap((file) => usesProblems(file, readLines(root, file)));
  return [...workflows, ...actions];
}

if (import.meta.main) {
  const problems = checkWorkflows(process.cwd());
  for (const problem of problems) process.stderr.write(`${problem}\n`);
  if (problems.length > 0) process.exitCode = 1;
  else process.stdout.write("check-workflows: ok\n");
}
