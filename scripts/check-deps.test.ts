import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { checkDeps } from "./check-deps.ts";

const roots: string[] = [];

function project(manifest: object): string {
  const root = mkdtempSync(join(tmpdir(), "check-deps-"));
  roots.push(root);
  writeFileSync(join(root, "package.json"), JSON.stringify(manifest));
  return root;
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

const clean = {
  dependencies: { next: "16.4.6", react: "19.3.1", "react-dom": "19.3.1" },
  devDependencies: { typescript: "6.0.3", vitest: "5.1.2" },
};

describe("check-deps", () => {
  test("the declared Node range satisfies the locked engines for supported platforms", () => {
    const semver: unknown = createRequire(import.meta.url)("semver");
    if (typeof semver !== "object" || semver === null || !("subset" in semver) || !("minVersion" in semver)) {
      throw new Error("The locked SemVer package must provide subset() and minVersion()");
    }
    const { subset, minVersion } = semver;
    if (typeof subset !== "function" || typeof minVersion !== "function") {
      throw new Error("The locked SemVer package must provide subset() and minVersion()");
    }

    const manifest: { engines: { node: string } } = JSON.parse(
      readFileSync(new URL("../package.json", import.meta.url), "utf8"),
    );
    const lockfile: { packages: Record<string, { engines?: { node?: string } }> } = JSON.parse(
      readFileSync(new URL("../package-lock.json", import.meta.url), "utf8"),
    );
    const supportedNode = manifest.engines.node;
    expect(lockfile.packages[""]?.engines?.node).toBe(supportedNode);
    const workflow = readFileSync(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8");
    const floor = /^\s*node-version: (\S+)\s*$/mu.exec(workflow)?.[1];
    expect(floor).toBe(String(minVersion(supportedNode)));
    const unsupportedPackage = "node_modules/@img/sharp-win32-ia32";
    expect(lockfile.packages[unsupportedPackage]).toMatchObject({ optional: true, os: ["win32"], cpu: ["ia32"] });
    const incompatible = Object.entries(lockfile.packages).flatMap(([path, pkg]) =>
      path !== "" &&
      path !== unsupportedPackage &&
      pkg.engines?.node !== undefined &&
      !subset(supportedNode, pkg.engines.node)
        ? [`${path} requires Node ${pkg.engines.node}`]
        : [],
    );
    expect(incompatible).toEqual([]);
  });

  test("fails on an unlisted dependency, naming its rule", () => {
    const problems = checkDeps(project({ ...clean, dependencies: { ...clean.dependencies, lodash: "4.17.21" } }));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/^deps: package\.json dependencies: lodash /);
  });

  test.each([
    ["overrides", { "react-dom": "npm:preact@10.27.2" }],
    ["resolutions", { react: "18.0.0" }],
    ["workspaces", ["packages/*"]],
    ["bundleDependencies", ["react"]],
  ])("fails on a %s field that adds or swaps packages, naming its rule", (field, value) => {
    const problems = checkDeps(project({ ...clean, [field]: value }));
    expect(problems).toEqual([expect.stringMatching(new RegExp(`^deps: package\.json ${field}: `))]);
  });

  test("passes dependencies from the allowlist", () => {
    expect(checkDeps(project(clean))).toEqual([]);
  });
});
