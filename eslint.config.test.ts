import { spawnSync } from "node:child_process";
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
import { ESLint } from "eslint";
import { afterAll, beforeAll, describe, expect, test } from "vitest";

const project = fileURLToPath(new URL(".", import.meta.url));
let root = "";

const planted: Readonly<Record<string, string>> = {
  "package.json": JSON.stringify({ type: "module" }),
  "shell/internal.ts": "export const panel = 1;\n",
  "shell/index.ts": 'export { panel } from "./internal";\n',
  "lib/launder.ts": 'export { panel } from "../shell/internal";\n',
  "ui/index.ts": 'import { panel } from "../lib/launder";\nexport const icon = panel;\n',
  "ui/config.ts": 'import config from "../root.config.mjs";\nexport const settings = config;\n',
  "ui/dynamic.ts": 'export const load = async () => import("../lib/launder");\n',
  "ui/dynamic-entry.ts": 'export const load = async () => import("../shell/internal");\n',
  "root.config.mjs": 'import { panel } from "./shell/index.ts";\nexport default panel;\n',
  "root.dynamic.config.mjs": 'export const load = async () => import("./shell/index.ts");\n',
  "root.template.config.mjs": "export const load = async () => import(`./shell/index.ts`);\n",
  "root.sibling.config.mjs": 'export const load = async () => import("./root.config.mjs");\n',
  "motion/engine/clock.ts": [
    "export const stamp = (): number => Date.now();",
    "export const made = (): Date => new Date();",
    "export const since = (): number => performance.now();",
    "",
  ].join("\n"),
  "scripts/clock.ts": [
    "export const stamp = (): number => Date.now();",
    "export const since = (): number => performance.now();",
    "",
  ].join("\n"),
  "ui/Link.module.css": ".link {\n  color: inherit;\n}\n",
  "ui/Link.css": ".link {\n  color: inherit;\n}\n",
  "ui/styled.tsx": [
    'import styles from "./Link.module.css";',
    'import "./Link.css";',
    'export { default as sheet } from "./Link.module.css";',
    'export const later = import("./Link.css");',
    "export const link = styles;",
    "",
  ].join("\n"),
  "content/a.css": ".a {\n  color: inherit;\n}\n",
  "content/styled.ts": 'import "./a.css";\nexport const a = 1;\n',
  "features/resume/b.css": ".b {\n  color: inherit;\n}\n",
  "features/resume/styled.tsx": 'import "./b.css";\nexport const b = 1;\n',
  "shell/c.module.css": ".c {\n  color: inherit;\n}\n",
  "shell/styled.tsx": 'import styles from "./c.module.css";\nexport const c = styles;\n',
  "motion/engine/index.ts": [
    'import { useState } from "react";',
    'import { join } from "node:path";',
    "export const reads = [useState, join, document.title, window.innerWidth, requestAnimationFrame, localStorage];",
    "",
  ].join("\n"),
  "motion/engine/ambient.ts": [
    "declare const window: { scrollTo(x: number, y: number): void };",
    "declare let screen: number;",
    "declare var viewport: number;",
    "declare function addEventListener(type: string, listener: () => void): void;",
    "declare global {",
    "  const visualViewport: number;",
    "}",
    'declare module "dom" {}',
    "declare namespace Host {}",
    "declare class Image {}",
    "declare enum Mode {}",
    "export function lerp(a: number, b: number): number;",
    "export function lerp(a: number, b: number): number {",
    "  return a + b;",
    "}",
    "",
  ].join("\n"),
  "motion/engine/host.ts": [
    "type Host = { scrollTo(x: number, y: number): void };",
    'const host: Host = Function("return this")();',
    'const viaNew: Host = new Function("return this")();',
    'const viaEval: Host = eval("this");',
    "const viaGlobal = globalThis;",
    "const viaSelf = self;",
    "const viaThis = this;",
    "const viaArrow = () => this;",
    "export const hosts = [host, viaNew, viaEval, viaGlobal, viaSelf, viaThis, viaArrow];",
    "export class Spring {",
    "  speed = 1;",
    "  step(): number {",
    "    return this.speed;",
    "  }",
    "}",
    "export function bound(this: Spring): number {",
    "  return this.speed;",
    "}",
    "",
  ].join("\n"),
  "motion/engine/step.test.ts": [
    'import fc from "fast-check";',
    'import { test } from "vitest";',
    'import { reads } from "./index";',
    "test('holds', () => fc.assert(fc.property(fc.integer(), () => reads.length > 0)));",
    "",
  ].join("\n"),
};

async function messages(file: string): Promise<string[]> {
  const eslint = new ESLint({ cwd: root, overrideConfig: { settings: { "boundaries/root-path": root } } });
  const [result] = await eslint.lintFiles([file]);
  return (result?.messages ?? []).map((message) => `${message.line}:${message.ruleId ?? ""}`);
}

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "eslint-layout-"));
  copyFileSync(join(project, "eslint.config.mjs"), join(root, "eslint.config.mjs"));
  symlinkSync(join(project, "node_modules"), join(root, "node_modules"), "junction");
  for (const [path, text] of Object.entries(planted)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
});

afterAll(() => {
  const link = join(root, "node_modules");
  if (existsSync(link) && lstatSync(link).isSymbolicLink()) unlinkSync(link);
  rmSync(root, { recursive: true, force: true });
});

describe("eslint layout rules", () => {
  test("a folder outside the layout may not import a listed folder", async () => {
    expect(await messages("lib/launder.ts")).toEqual(["1:boundaries/dependencies"]);
  }, 60_000);

  test("a listed folder may not import a file outside the listed folders", async () => {
    expect(await messages("ui/index.ts")).toEqual(["1:boundaries/dependencies"]);
    expect(await messages("ui/config.ts")).toEqual(["1:boundaries/dependencies"]);
  }, 60_000);

  test("a listed folder may not reach another folder through a dynamic import either", async () => {
    expect(await messages("ui/dynamic.ts")).toEqual(["1:boundaries/dependencies"]);
    expect(await messages("ui/dynamic-entry.ts")).toEqual(["1:boundaries/dependencies"]);
  }, 60_000);

  test("ui, content and features/resume import no CSS, in any import form", async () => {
    expect(await messages("ui/styled.tsx")).toEqual([
      "1:no-restricted-imports",
      "2:no-restricted-imports",
      "3:no-restricted-imports",
      "4:no-restricted-syntax",
    ]);
    expect(await messages("content/styled.ts")).toEqual(["1:no-restricted-imports"]);
    expect(await messages("features/resume/styled.tsx")).toEqual(["1:no-restricted-imports"]);
  }, 60_000);

  test("shell may still import its CSS modules", async () => {
    expect(await messages("shell/styled.tsx")).toEqual([]);
  }, 60_000);

  test("a root config file may not import a listed folder", async () => {
    expect(await messages("root.config.mjs")).toEqual(["1:no-restricted-imports"]);
  }, 60_000);

  test("a root config file may not reach a listed folder through a dynamic import either", async () => {
    expect(await messages("root.dynamic.config.mjs")).toEqual(["1:no-restricted-syntax"]);
    expect(await messages("root.template.config.mjs")).toEqual(["1:no-restricted-syntax"]);
    expect(await messages("root.sibling.config.mjs")).toEqual([]);
  }, 60_000);

  test("motion/engine reads time only through its Clock port", async () => {
    expect(await messages("motion/engine/clock.ts")).toEqual([
      "1:no-restricted-globals",
      "2:no-restricted-globals",
      "3:no-restricted-globals",
    ]);
    expect(await messages("scripts/clock.ts")).toEqual([]);
  }, 60_000);

  test("motion/engine imports no package and uses no browser global", async () => {
    expect(await messages("motion/engine/index.ts")).toEqual([
      "1:boundaries/dependencies",
      "2:boundaries/dependencies",
      "3:no-restricted-globals",
      "3:no-restricted-globals",
      "3:no-restricted-globals",
      "3:no-restricted-globals",
    ]);
  }, 60_000);

  test("motion/engine may not declare an ambient global, module or value", async () => {
    const lines = (await messages("motion/engine/ambient.ts")).filter((message) =>
      message.endsWith(":no-restricted-syntax"),
    );
    expect(lines).toEqual([1, 2, 3, 4, 5, 8, 9, 10, 11].map((line) => `${line}:no-restricted-syntax`));
  }, 60_000);

  test("motion/engine may not reach the host through Function, eval, globalThis, self or a module-scope this", async () => {
    const lines = (await messages("motion/engine/host.ts")).filter((message) =>
      /:(?:no-restricted-globals|no-restricted-syntax|no-new-func|no-implied-eval)$/.test(message),
    );
    expect(lines.sort()).toEqual([
      "2:no-new-func",
      "2:no-restricted-globals",
      "3:no-new-func",
      "3:no-restricted-globals",
      "4:no-restricted-globals",
      "5:no-restricted-globals",
      "6:no-restricted-globals",
      "7:no-restricted-syntax",
      "8:no-restricted-syntax",
    ]);
  }, 60_000);

  test("motion/engine tests may import vitest and fast-check", async () => {
    expect(await messages("motion/engine/step.test.ts")).toEqual([]);
  }, 60_000);
});

describe("the linters on generated output under .cache/", () => {
  const linters: [string, string, readonly string[]][] = [
    ["eslint", "node_modules/eslint/bin/eslint.js", [".", "--max-warnings", "0"]],
    ["stylelint", "node_modules/stylelint/bin/stylelint.mjs", ["**/*.css", "--allow-empty-input"]],
    ["prettier", "node_modules/prettier/bin/prettier.cjs", ["--check", "."]],
  ];

  test.each(linters)(
    "%s passes with a CommonJS build in .cache/resume/",
    (_name, bin, argv) => {
      const cache = mkdtempSync(join(tmpdir(), "eslint-cache-"));
      try {
        symlinkSync(join(project, "node_modules"), join(cache, "node_modules"), "junction");
        for (const file of ["eslint.config.mjs", "stylelint.config.mjs", ".prettierignore", ".prettierrc.json"]) {
          copyFileSync(join(project, file), join(cache, file));
        }
        writeFileSync(join(cache, "package.json"), `${JSON.stringify({ type: "module" }, undefined, 2)}\n`);
        mkdirSync(join(cache, ".cache", "resume"), { recursive: true });
        writeFileSync(
          join(cache, ".cache", "resume", "build-resume.js"),
          'const { join } = require("node:path");\nmodule.exports = join(".", "resume.pdf");\n',
        );
        writeFileSync(join(cache, ".cache", "resume", "resume.css"), ".a{transition:filter 1s}\n");
        const result = spawnSync(process.execPath, [join(project, ...bin.split("/")), ...argv], {
          cwd: cache,
          encoding: "utf8",
        });
        const output = `${result.stdout}${result.stderr}`;
        expect(output, output).not.toMatch(/\.cache|resume/);
        expect(result.status, output).toBe(0);
      } finally {
        const link = join(cache, "node_modules");
        if (existsSync(link) && lstatSync(link).isSymbolicLink()) unlinkSync(link);
        rmSync(cache, { recursive: true, force: true });
      }
    },
    60_000,
  );
});
