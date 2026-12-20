import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, test } from "vitest";
import { checkWorkflows } from "./check-workflows.ts";

const roots: string[] = [];
const sha = "fbc6f3992d24b796d5a048ff273f7fcc4a7b6c09";
const pinned = `actions/checkout@${sha} # v5.1.0`;
const ci = ".github/workflows/ci.yml";
const readOnlyTop = ["permissions:", "  contents: read"];
const readOnlyJob = ["    permissions:", "      contents: read"];
const onlyDeploy = "only the deploy job may widen, and only to pages: write and id-token: write";
const mainPush = "if: github.event_name == 'push' && github.ref == 'refs/heads/main'";
const pagesDeploy = [
  "  deploy:",
  "    needs: verify",
  `    ${mainPush}`,
  "    runs-on: ubuntu-24.04",
  "    permissions:",
  "      pages: write",
  "      id-token: write",
  "    environment:",
  "      name: github-pages",
  "    steps:",
  "      - uses: actions/deploy-pages@d6db90164ac5ed86f2b6aed7e0febac5b3c0c03e # v4.0.5",
];
const notDeploy = (id: string): string => `has the id ${id}, not deploy`;
const noEnvironment = "declares no environment: with name: github-pages";
const noMainPush =
  "has no if: limiting it to a push to main (github.event_name == 'push' && github.ref == 'refs/heads/main')";
const runsCode = "has a run: step or a local ./ action, so project code would hold the token";

function pagesOnly(line: number, id: string, grant: string, misses: string[]): string {
  return `workflows/permissions: ${ci}:${line}: job ${id} grants ${grant}, which only the Pages deploy job may; it ${misses.join("; it ")}`;
}

function project(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "check-workflows-"));
  roots.push(root);
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

function workflow(uses: string, top = readOnlyTop, job = readOnlyJob, id = "verify"): string {
  return [
    "name: CI",
    "on: push",
    ...top,
    "jobs:",
    `  ${id}:`,
    "    runs-on: ubuntu-24.04",
    ...job,
    "    steps:",
    `      - uses: ${uses}`,
    "",
  ].join("\n");
}

function withJobs(...jobs: string[][]): string {
  return `${workflow(pinned)}${jobs.map((job) => `${job.join("\n")}\n`).join("")}`;
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("check-workflows", () => {
  test.each([
    ["a tag ref", "actions/checkout@v5"],
    ["a branch ref", "actions/checkout@main"],
    ["a short SHA", "actions/checkout@fbc6f39 # v5.1.0"],
  ])("fails %s, naming the file and line", (_, uses) => {
    expect(checkWorkflows(project({ [ci]: workflow(uses) }))).toEqual([
      `workflows/pin: ${ci}:11: uses ${uses.split(" ")[0]} is not pinned to a full 40-character commit SHA`,
    ]);
  });

  test("fails a pinned uses: with no trailing tag comment, naming the file and line", () => {
    expect(checkWorkflows(project({ [ci]: workflow(`actions/checkout@${sha}`) }))).toEqual([
      `workflows/tag: ${ci}:11: uses actions/checkout@${sha} has no trailing release tag comment, as in # v5.1.0`,
    ]);
  });

  test("fails a workflow with no top-level permissions: block, naming the file and line", () => {
    expect(checkWorkflows(project({ [ci]: workflow(pinned, []) }))).toEqual([
      `workflows/permissions: ${ci}:1: the workflow has no top-level permissions: block`,
    ]);
  });

  test.each([
    ["write-all", ["permissions: write-all"], 3, "write-all"],
    ["contents: write", ["permissions:", "  contents: write"], 4, "contents: write"],
  ])("fails top-level %s, naming the file and line", (_, top, line, grant) => {
    expect(checkWorkflows(project({ [ci]: workflow(pinned, top) }))).toEqual([
      `workflows/permissions: ${ci}:${line}: the top-level permissions grant ${grant}; keep them read-only`,
    ]);
  });

  test("fails a verify job granting contents: write", () => {
    const job = ["    permissions:", "      contents: write"];
    expect(checkWorkflows(project({ [ci]: workflow(pinned, readOnlyTop, job) }))).toEqual([
      `workflows/permissions: ${ci}:9: job verify grants contents: write; ${onlyDeploy}`,
    ]);
  });

  test("passes the Pages deploy job and fails it on contents: write alone", () => {
    expect(checkWorkflows(project({ [ci]: withJobs(pagesDeploy) }))).toEqual([]);
    const widened = pagesDeploy.toSpliced(7, 0, "      contents: write");
    expect(checkWorkflows(project({ [ci]: withJobs(widened) }))).toEqual([
      `workflows/permissions: ${ci}:19: job deploy grants contents: write; ${onlyDeploy}`,
    ]);
  });

  test.each([
    ["no environment: name: github-pages", pagesDeploy.toSpliced(7, 2), 17, [noEnvironment]],
    ["no if: limiting it to a push to main", pagesDeploy.toSpliced(2, 1), 16, [noMainPush]],
    ["a run: step", [...pagesDeploy, "      - run: npm ci --engine-strict"], 17, [runsCode]],
    ["a local ./ action", [...pagesDeploy, "      - uses: ./.github/actions/setup"], 17, [runsCode]],
  ])("fails a deploy job with %s, naming each grant and the condition", (_, deploy, line, misses) => {
    expect(checkWorkflows(project({ [ci]: withJobs(deploy) }))).toEqual([
      pagesOnly(line, "deploy", "pages: write", misses),
      pagesOnly(line + 1, "deploy", "id-token: write", misses),
    ]);
  });

  test("fails a deploy job on pull_request in another workflow granting id-token: write", () => {
    const preview = [
      "name: Preview",
      "on: pull_request",
      ...readOnlyTop,
      "jobs:",
      "  deploy:",
      "    runs-on: ubuntu-24.04",
      "    permissions:",
      "      contents: read",
      "      id-token: write",
      "    steps:",
      `      - uses: ${pinned}`,
      "      - run: npm ci --engine-strict",
      "",
    ];
    const files = { [ci]: withJobs(pagesDeploy), ".github/workflows/preview.yml": preview.join("\n") };
    expect(checkWorkflows(project(files))).toEqual([
      pagesOnly(10, "deploy", "id-token: write", [noEnvironment, noMainPush, runsCode]).replace(
        ci,
        ".github/workflows/preview.yml",
      ),
    ]);
  });

  test("fails one deploy job that runs npm ci and the tests on every event, as in GitHub's Pages starter", () => {
    const starter = [
      "name: CI",
      "on:",
      "  pull_request:",
      "  push:",
      ...readOnlyTop,
      "jobs:",
      "  deploy:",
      "    runs-on: ubuntu-24.04",
      "    permissions:",
      "      contents: read",
      "      pages: write",
      "      id-token: write",
      "    environment:",
      "      name: github-pages",
      "    steps:",
      `      - uses: ${pinned}`,
      "      - run: npm ci --engine-strict",
      "      - run: npm test",
      `      - ${mainPush}`,
      "        uses: actions/deploy-pages@d6db90164ac5ed86f2b6aed7e0febac5b3c0c03e # v4.0.5",
      "",
    ];
    expect(checkWorkflows(project({ [ci]: starter.join("\n") }))).toEqual([
      pagesOnly(12, "deploy", "pages: write", [noMainPush, runsCode]),
      pagesOnly(13, "deploy", "id-token: write", [noMainPush, runsCode]),
    ]);
  });

  test.each([
    ["double-quoted", '"release"'],
    ["single-quoted", "'release'"],
  ])("fails a %s job id after the deploy job granting id-token: write and pages: write", (_, key) => {
    const release = [
      `  ${key}:`,
      "    runs-on: ubuntu-24.04",
      "    permissions:",
      "      id-token: write",
      "      pages: write",
      "    steps:",
      `      - uses: ${pinned}`,
    ];
    const misses = [notDeploy("release"), noEnvironment, noMainPush];
    expect(checkWorkflows(project({ [ci]: withJobs(pagesDeploy, release) }))).toEqual([
      pagesOnly(26, "release", "id-token: write", misses),
      pagesOnly(27, "release", "pages: write", misses),
    ]);
  });

  test("fails a verify job granting pages: write and id-token: write, naming each line", () => {
    const job = ["    permissions:", "      contents: read", "      pages: write", "      id-token: write"];
    const misses = [notDeploy("verify"), noEnvironment, noMainPush];
    expect(checkWorkflows(project({ [ci]: workflow(pinned, readOnlyTop, job) }))).toEqual([
      pagesOnly(10, "verify", "pages: write", misses),
      pagesOnly(11, "verify", "id-token: write", misses),
    ]);
  });

  test("fails a second job, not deploy, granting id-token: write", () => {
    const release = [
      "  release:",
      "    runs-on: ubuntu-24.04",
      "    permissions:",
      "      id-token: write",
      "    steps:",
      `      - uses: ${pinned}`,
    ];
    expect(checkWorkflows(project({ [ci]: withJobs(release) }))).toEqual([
      pagesOnly(15, "release", "id-token: write", [notDeploy("release"), noEnvironment, noMainPush]),
    ]);
  });

  test("fails a verify job's one-line { pages: write, id-token: write }", () => {
    const job = ["    permissions: { pages: write, id-token: write }"];
    const misses = [notDeploy("verify"), noEnvironment, noMainPush];
    expect(checkWorkflows(project({ [ci]: workflow(pinned, readOnlyTop, job) }))).toEqual([
      pagesOnly(8, "verify", "pages: write", misses),
      pagesOnly(8, "verify", "id-token: write", misses),
    ]);
  });

  test("fails an unpinned uses: inside a local composite action, naming the file and line", () => {
    const action = ["name: setup", "runs:", "  using: composite", "  steps:", "    - uses: actions/setup-node@v5", ""];
    const files = { [ci]: workflow("./.github/actions/setup"), ".github/actions/setup/action.yml": action.join("\n") };
    expect(checkWorkflows(project(files))).toEqual([
      "workflows/pin: .github/actions/setup/action.yml:5: uses actions/setup-node@v5 is not pinned to a full 40-character commit SHA",
    ]);
  });

  test("passes a local ./ action", () => {
    expect(checkWorkflows(project({ [ci]: workflow("./.github/actions/setup") }))).toEqual([]);
  });

  test("passes the repo's own workflows", () => {
    expect(checkWorkflows(fileURLToPath(new URL("..", import.meta.url)))).toEqual([]);
  });
});
