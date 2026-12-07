import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const tokens = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");

const declarations = [...tokens.matchAll(/[{;]\s*(color-scheme|--(?:ref|sys)-[\w-]+)\s*:\s*([^;{}]+)/gu)].map(
  ([, name, value]) => [name ?? "", value?.trim() ?? ""] as const,
);
const roles = new Map(declarations);

test("defines the dark system roles once on the unconditional root", () => {
  expect(tokens.trim()).toMatch(/^:root\s*\{[^{}]*\}$/u);
  expect(tokens).not.toMatch(/light-dark\s*\(|--sys-scheme\b|(?:data|prefers)-(?:theme|color-scheme)\b/iu);

  const palette = {
    "color-scheme": "dark",
    "--ref-white": "white",
    "--ref-ink": "#15171c",
    "--ref-night": "#12161f",
    "--ref-dusk": "#191e2a",
    "--ref-slate": "#202632",
    "--ref-steel": "#2f3644",
    "--ref-shadow": "rgb(0 0 0 / 30%)",
    "--ref-moon": "#e7e9ef",
    "--ref-mist": "#c0c6d2",
    "--sys-surface": "var(--ref-night)",
    "--sys-surface-raised": "var(--ref-slate)",
    "--sys-shadow-raised": "0 18px 40px var(--ref-shadow)",
    "--sys-text": "var(--ref-moon)",
    "--sys-text-muted": "var(--ref-mist)",
    "--sys-rule": "var(--ref-steel)",
    "--sys-focus": "var(--ref-moon)",
    "--sys-panel": "var(--ref-dusk)",
  };
  expect(Object.fromEntries(roles)).toEqual(palette);
  expect(declarations).toHaveLength(Object.keys(palette).length);
});

function luminance(palette: ReadonlyMap<string, string>, role: string): number {
  const reference = /^var\((--ref-[\w-]+)\)$/u.exec(palette.get(role) ?? "")?.[1];
  const hex = reference && palette.get(reference);
  if (!hex || !/^#[\da-f]{6}$/iu.test(hex)) throw new Error(`Expected ${role} to resolve to an sRGB hex colour`);
  const channel = (start: number): number => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function expectRaisedContrast(palette: ReadonlyMap<string, string>, surfaceRole = "--sys-surface-raised") {
  const surface = luminance(palette, surfaceRole);
  for (const role of ["--sys-text", "--sys-text-muted"]) {
    const text = luminance(palette, role);
    const contrast = (Math.max(text, surface) + 0.05) / (Math.min(text, surface) + 0.05);
    expect(contrast, role).toBeGreaterThanOrEqual(4.5);
  }
}

test.each(["--sys-surface", "--sys-panel", "--sys-surface-raised"])(
  "primary and muted text meet 4.5:1 on %s",
  (surface) => {
    expectRaisedContrast(roles, surface);
  },
);

test("the panel is a lighter shade of the page and the cards lighter again", () => {
  const page = luminance(roles, "--sys-surface");
  const panel = luminance(roles, "--sys-panel");
  const card = luminance(roles, "--sys-surface-raised");
  expect(panel).toBeGreaterThan(page);
  expect(card).toBeGreaterThan(panel);
  expect(luminance(roles, "--sys-text-muted")).toBeLessThan(luminance(roles, "--sys-text"));
});

test("a lighter surface fails when only the muted text loses contrast", () => {
  const tooLight = new Map(roles).set("--ref-stone", "#5a6272").set("--sys-surface-raised", "var(--ref-stone)");
  expect(() => expectRaisedContrast(tooLight)).toThrow("--sys-text-muted");
});

test("each reference colour is used by the site or the printed résumé", () => {
  const resume = readFileSync(new URL("../features/resume/resume.css", import.meta.url), "utf8");
  for (const colour of tokens.match(/--ref-[\w-]+(?=\s*:)/gu) ?? []) {
    expect(tokens + resume).toContain(`var(${colour})`);
  }
});
