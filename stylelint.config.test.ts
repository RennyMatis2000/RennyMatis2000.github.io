import { join } from "node:path";
import { fileURLToPath } from "node:url";
import stylelint from "stylelint";
import { describe, expect, test } from "vitest";

const project = fileURLToPath(new URL(".", import.meta.url));
const configFile = join(project, "stylelint.config.mjs");

async function rules(code: string): Promise<string[]> {
  const result = await stylelint.lint({ code, codeFilename: join(project, "shell/Panel.module.css"), configFile });
  return result.results.flatMap((file) => file.warnings.map((warning) => warning.rule)).sort();
}

const allowed = "declaration-property-value-allowed-list";
const keyframes = "portfolio/keyframes-animate-transform-opacity-only";

describe("stylelint's animation rule", () => {
  test.each([
    ["a filter transition", ".a {\n  transition: filter 200ms;\n}\n", [allowed]],
    ["a clip-path transition", ".a {\n  transition: clip-path 200ms ease;\n}\n", [allowed]],
    [
      "a width transition",
      ".a {\n  transition: width 1s;\n}\n",
      [allowed, "plugin/no-low-performance-animation-properties"],
    ],
    [
      "an all transition",
      ".a {\n  transition: all 200ms;\n}\n",
      [allowed, "plugin/no-low-performance-animation-properties"],
    ],
    ["a filter transition-property", ".a {\n  transition-property: filter;\n}\n", [allowed]],
    ["a filter will-change", ".a {\n  will-change: filter;\n}\n", [allowed]],
    ["a filter inside @keyframes", "@keyframes reveal {\n  to {\n    filter: blur(0);\n  }\n}\n", [keyframes]],
    [
      "a width inside @keyframes",
      "@keyframes grow {\n  to {\n    width: 100%;\n  }\n}\n",
      ["plugin/no-low-performance-animation-properties", keyframes],
    ],
  ])("fails %s", async (_name, code, expected) => {
    expect(await rules(code)).toEqual(expected);
  });

  test.each([
    [
      "transform and opacity transitions",
      ".a {\n  transition:\n    transform 200ms ease,\n    opacity 150ms cubic-bezier(0.2, 0, 0, 1);\n}\n",
    ],
    ["a transition-property list", ".a {\n  transition-property: transform, opacity;\n}\n"],
    ["a will-change list", ".a {\n  will-change: transform, opacity;\n}\n"],
    ["none", ".a {\n  transition: none;\n  will-change: none;\n}\n"],
    ["a none transition-property", ".a {\n  transition-property: none;\n}\n"],
    [
      "transform and opacity keyframes",
      "@keyframes reveal {\n  from {\n    transform: translateY(8px);\n    opacity: 0;\n  }\n\n  to {\n    transform: none;\n    opacity: 1;\n  }\n}\n",
    ],
  ])("passes %s", async (_name, code) => {
    expect(await rules(code)).toEqual([]);
  });
});
