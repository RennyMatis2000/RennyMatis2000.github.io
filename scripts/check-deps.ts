import { readFileSync } from "node:fs";
import { join } from "node:path";

const runtime: ReadonlySet<string> = new Set(["next", "react", "react-dom"]);

const dev: ReadonlySet<string> = new Set([
  "typescript",
  "@types/react",
  "@types/react-dom",
  "@types/node",
  "eslint",
  "typescript-eslint",
  "eslint-config-next",
  "eslint-plugin-boundaries",
  "eslint-plugin-eslint-comments",
  "prettier",
  "stylelint",
  "stylelint-config-standard",
  "stylelint-high-performance-animation",
  "vitest",
  "jsdom",
  "@testing-library/react",
  "fast-check",
  "@playwright/test",
  "@axe-core/playwright",
  "@lhci/cli",
  "pdfjs-dist",
  "secretlint",
  "@secretlint/secretlint-rule-preset-recommend",
  "simple-git-hooks",
]);

const otherFields = [
  "optionalDependencies",
  "peerDependencies",
  "bundleDependencies",
  "bundledDependencies",
  "overrides",
  "resolutions",
  "workspaces",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function entries(manifest: Record<string, unknown>, field: string): [string, unknown][] {
  const value = manifest[field];
  if (value === undefined) return [];
  if (Array.isArray(value)) return value.map((name) => [String(name), "*"]);
  return isRecord(value) ? Object.entries(value) : [[field, value]];
}

export function checkDeps(root: string): string[] {
  const manifest: unknown = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  if (!isRecord(manifest)) return ["deps: package.json: not a JSON object"];
  const problems: string[] = [];
  const groups: [string, ReadonlySet<string>][] = [
    ["dependencies", runtime],
    ["devDependencies", dev],
  ];
  for (const [field, allowlist] of groups) {
    for (const [name, version] of entries(manifest, field)) {
      if (!allowlist.has(name)) {
        problems.push(`deps: package.json ${field}: ${name} is not on the allowlist in scripts/check-deps.ts`);
      }
      if (typeof version !== "string" || !/^\d+\.\d+\.\d+(?:-[\w.]+)?$/.test(version)) {
        problems.push(`deps/exact: package.json ${field}: ${name} must be pinned to an exact version`);
      }
    }
  }
  for (const field of otherFields) {
    for (const [name] of entries(manifest, field)) {
      problems.push(
        `deps: package.json ${field}: ${name} is not allowed; only dependencies and devDependencies may add or swap packages`,
      );
    }
  }
  return problems;
}

if (import.meta.main) {
  const problems = checkDeps(process.cwd());
  for (const problem of problems) process.stderr.write(`${problem}\n`);
  if (problems.length > 0) process.exitCode = 1;
  else process.stdout.write("check-deps: ok\n");
}
