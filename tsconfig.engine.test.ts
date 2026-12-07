import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, test } from "vitest";

const project = fileURLToPath(new URL(".", import.meta.url));
const tsc = join(project, "node_modules", "typescript", "bin", "tsc");
const roots: string[] = [];

function typecheck(files: Readonly<Record<string, string>>): { status: number | null; output: string } {
  const root = mkdtempSync(join(tmpdir(), "engine-"));
  roots.push(root);
  copyFileSync(join(project, "tsconfig.engine.json"), join(root, "tsconfig.engine.json"));
  mkdirSync(join(root, "motion", "engine"), { recursive: true });
  for (const [path, text] of Object.entries(files)) writeFileSync(join(root, path), text);
  const result = spawnSync(process.execPath, [tsc, "--noEmit", "-p", "tsconfig.engine.json"], {
    cwd: root,
    encoding: "utf8",
  });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("motion/engine type-check", () => {
  test.each([
    'addEventListener("wheel", () => undefined);',
    "scrollTo(0, 0);",
    "export const r = new DOMRect(0, 0, 1, 1);",
    "export const v = visualViewport;",
    "export const i = new Image();",
    "export const t = setTimeout;",
    "export const d = document.body;",
  ])("fails %j, which needs the DOM or a host", (line) => {
    const result = typecheck({ "motion/engine/index.ts": `${line}\nexport {};\n` });
    expect(result.status).not.toBe(0);
    expect(result.output).toMatch(/motion\/engine\/index\.ts\(1,\d+\): error TS(2304|2584): Cannot find name/);
  });

  test("passes pure TypeScript and leaves tests to the main type-check", () => {
    const result = typecheck({
      "motion/engine/index.ts": [
        "export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;",
        "export const bands = Object.groupBy([1, 2, 3], (n) => (n > 1 ? 'high' : 'low'));",
        "",
      ].join("\n"),
      "motion/engine/index.test.ts": 'import { test } from "vitest";\ntest("x", () => document.body);\n',
    });
    expect(result).toEqual({ status: 0, output: "" });
  });
});
