import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { checkComments } from "./check-comments.ts";

const repos: string[] = [];

function repo(files: Readonly<Record<string, string>>): string {
  const root = mkdtempSync(join(tmpdir(), "check-comments-"));
  repos.push(root);
  execFileSync("git", ["init", "--quiet"], { cwd: root });
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

afterEach(() => {
  for (const root of repos.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("check-comments", () => {
  test("fails on a disallowed comment, naming its rule", () => {
    const root = repo({ "ui/thing.ts": "// explains the code\nexport const a = 1;\n" });
    const problems = checkComments(root);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/^comments: ui\/thing\.ts:1: /);
  });

  test("passes every allowed comment kind and skips next-env.d.ts", () => {
    const root = repo({
      "package.json": JSON.stringify({ dependencies: { next: "1.0.0" } }),
      "next-env.d.ts": '/// <reference types="next" />\n// generated\n',
      "ui/licensed.ts": "/* SPDX-License-Identifier: MIT */\nexport const a = 1;\n",
      "ui/thing.tsx": [
        "/** The answer, shown to visitors. */",
        "export const answer = 42;",
        "export interface Shape {",
        "  /** Width in pixels. */",
        "  readonly width: number;",
        "}",
        "// Gotcha(next): static export drops rewrites.",
        "// eslint-disable-next-line no-restricted-syntax -- the browser fires no other event",
        "// Chromium clips the shadow: https://issues.chromium.org/issues/123456",
        "export const view = <p>// not a comment</p>;",
        "",
      ].join("\n"),
      "ui/thing.module.css":
        '/* stylelint-disable-next-line color-no-hex -- brand mark colour */\n.a { content: "/* not a comment */"; }\n',
    });
    expect(checkComments(root)).toEqual([]);
  });
});
