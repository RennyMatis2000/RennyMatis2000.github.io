import { join } from "node:path";
import { fileURLToPath } from "node:url";
import stylelint from "stylelint";
import { describe, expect, test } from "vitest";

const project = fileURLToPath(new URL(".", import.meta.url));
const configFile = join(project, "stylelint.config.mjs");

async function rules(code: string, relativePath = "shell/Panel.module.css"): Promise<string[]> {
  const result = await stylelint.lint({ code, codeFilename: join(project, relativePath), configFile });
  return result.results.flatMap((file) => file.warnings.map((warning) => warning.rule)).sort();
}

const allowed = "declaration-property-value-allowed-list";
const keyframes = "portfolio/keyframes-animate-transform-opacity-only";
const maxDuration = "portfolio/max-motion-duration";

describe("stylelint's animation rule", () => {
  test.each([
    ["a filter transition", ".a {\n  transition: filter 200ms;\n}\n", [allowed]],
    ["a clip-path transition", ".a {\n  transition: clip-path 200ms ease;\n}\n", [allowed]],
    [
      "a width transition",
      ".a {\n  transition: width 1s;\n}\n",
      [allowed, "plugin/no-low-performance-animation-properties", maxDuration],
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

describe("stylelint's max motion duration rule", () => {
  test.each([
    ["a transition exceeding 400ms", ".a {\n  transition: transform 401ms ease-out;\n}\n", "shell/Panel.module.css"],
    [
      "a transition in seconds exceeding 400ms",
      ".a {\n  transition: opacity 0.5s ease-out;\n}\n",
      "shell/Panel.module.css",
    ],
    [
      "a comma-separated transition list with one duration over 400ms",
      ".a {\n  transition:\n    transform 200ms cubic-bezier(0.2, 0, 0, 1),\n    opacity 0.45s ease-out;\n}\n",
      "shell/Panel.module.css",
    ],
    ["a transition-duration over 400ms", ".a {\n  transition-duration: 450ms;\n}\n", "shell/Panel.module.css"],
    ["an animation shorthand over 400ms", ".a {\n  animation: fade-in 0.5s ease-out;\n}\n", "shell/Panel.module.css"],
    ["an animation-duration over 400ms", ".a {\n  animation-duration: 1s;\n}\n", "shell/Panel.module.css"],
    [
      "a --*-duration token over 400ms in styles/tokens.css",
      ":root {\n  --reveal-duration: 450ms;\n}\n",
      "styles/tokens.css",
    ],
  ])("fails %s", async (_name, code, file) => {
    expect(await rules(code, file)).toEqual([maxDuration]);
  });

  test.each([
    [
      "a transition at the exact 400ms limit",
      ".a {\n  transition: transform 400ms ease-out;\n}\n",
      "shell/Panel.module.css",
    ],
    ["a transition in seconds at 0.4s", ".a {\n  transition: opacity 0.4s ease-out;\n}\n", "shell/Panel.module.css"],
    [
      "an animation whose name contains digits and ms",
      ".a {\n  animation: fade-500ms 200ms ease-out;\n}\n",
      "shell/Panel.module.css",
    ],
    [
      "a --*-duration token within 400ms in styles/tokens.css",
      ":root {\n  --reveal-duration: 360ms;\n}\n",
      "styles/tokens.css",
    ],
  ])("passes %s", async (_name, code, file) => {
    expect(await rules(code, file)).toEqual([]);
  });
});
