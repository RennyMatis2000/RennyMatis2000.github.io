import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const tokens = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");
const projectsSource = readFileSync(new URL("../content/projects.ts", import.meta.url), "utf8");
const projectSlugs = [...projectsSource.matchAll(/slug\("([^"]+)"\)/gu)].map((match) => match[1] ?? "");

function parseBlock(source: string): Map<string, string> {
  return new Map(
    [...source.matchAll(/[{;]\s*(color-scheme|--(?:ref|sys)-[\w-]+)\s*:\s*([^;{}]+)/gu)].map(
      ([, name, value]) => [name ?? "", value?.trim() ?? ""] as const,
    ),
  );
}

const rootMatch = /^:root\s*\{([^{}]*)\}/u.exec(tokens);
const mediaDarkMatch =
  /@media\s*\(prefers-color-scheme:\s*dark\)\s*\{\s*:root:not\(\[data-theme="light"\]\)\s*\{([^{}]*)\}\s*\}/u.exec(
    tokens,
  );
const explicitDarkMatch = /:root\[data-theme="dark"\]\s*\{([^{}]*)\}/u.exec(tokens);

const rootBlock = parseBlock(`{${rootMatch?.[1] ?? ""}}`);
const mediaDarkBlock = parseBlock(`{${mediaDarkMatch?.[1] ?? ""}}`);
const explicitDarkBlock = parseBlock(`{${explicitDarkMatch?.[1] ?? ""}}`);

const fixedChromeRole = (key: string): boolean =>
  key.startsWith("--sys-chrome") && !key.startsWith("--sys-chrome-panel");

const refs = new Map([...rootBlock].filter(([key]) => key.startsWith("--ref-")));
const chromeRoles = new Map([...rootBlock].filter(([key]) => key.startsWith("--sys-chrome")));
const lightThemeRoles = new Map([...rootBlock].filter(([key]) => key.startsWith("--sys-") && !fixedChromeRole(key)));
const darkThemeRoles = new Map([...explicitDarkBlock].filter(([key]) => key.startsWith("--sys-")));

const lightPalette = new Map([...refs, ...chromeRoles, ...lightThemeRoles]);
const darkPalette = new Map([...refs, ...chromeRoles, ...darkThemeRoles]);

function expandHex(hex: string): string {
  if (/^#[\da-f]{3}$/iu.test(hex)) {
    return `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`;
  }
  return hex;
}

function resolveHex(palette: ReadonlyMap<string, string>, role: string): string {
  const reference = /^var\((--ref-[\w-]+)\)$/u.exec(palette.get(role) ?? "")?.[1];
  const raw = reference && palette.get(reference);
  const hex = raw ? expandHex(raw) : undefined;
  if (!hex || !/^#[\da-f]{6}$/iu.test(hex)) throw new Error(`Expected ${role} to resolve to an sRGB hex colour`);
  return hex;
}

function luminance(palette: ReadonlyMap<string, string>, role: string): number {
  const hex = resolveHex(palette, role);
  const channel = (start: number): number => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function contrastRatio(palette: ReadonlyMap<string, string>, foreground: string, background: string): number {
  const fg = luminance(palette, foreground);
  const bg = luminance(palette, background);
  return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
}

function hueOf(hex: string): number {
  const r = Number.parseInt(hex.slice(1, 3), 16) / 255;
  const g = Number.parseInt(hex.slice(3, 5), 16) / 255;
  const b = Number.parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  if (delta === 0) return 0;
  const segment = max === r ? ((g - b) / delta) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
  return (segment * 60 + 360) % 360;
}

function expectTextContrast(palette: ReadonlyMap<string, string>, surfaceRole: string): void {
  for (const role of ["--sys-text", "--sys-text-muted"]) {
    expect(contrastRatio(palette, role, surfaceRole), `${role} on ${surfaceRole}`).toBeGreaterThanOrEqual(4.5);
  }
}

test("defines one set of --sys-* roles for light and dark themes, with identical media and explicit dark blocks", () => {
  expect(rootMatch).not.toBeNull();
  expect(mediaDarkMatch).not.toBeNull();
  expect(explicitDarkMatch).not.toBeNull();
  expect(rootBlock.get("color-scheme")).toBe("light");
  expect(mediaDarkBlock.get("color-scheme")).toBe("dark");
  expect(explicitDarkBlock.get("color-scheme")).toBe("dark");

  expect(Object.fromEntries(mediaDarkBlock)).toEqual(Object.fromEntries(explicitDarkBlock));
  expect([...lightThemeRoles.keys()].sort()).toEqual([...darkThemeRoles.keys()].sort());
  expect(tokens).not.toMatch(/--sys-panel\b|--font-heading-stack\b|--type-display\b/u);
});

test("defines one accent per theme sharing the same teal hue, and no per-project colour", () => {
  expect(tokens).not.toMatch(/--(?!ref-)[\w-]+:\s*#[\da-f]+/iu);
  const lightAccents = [...lightThemeRoles.keys()].filter((name) => /accent(?!-text)/u.test(name));
  const darkAccents = [...darkThemeRoles.keys()].filter((name) => /accent(?!-text)/u.test(name));
  expect(lightAccents).toEqual(["--sys-accent"]);
  expect(darkAccents).toEqual(["--sys-accent"]);

  const darkHue = hueOf(resolveHex(darkPalette, "--sys-accent"));
  const lightHue = hueOf(resolveHex(lightPalette, "--sys-accent"));
  const chromeHue = hueOf(resolveHex(lightPalette, "--sys-chrome-accent"));
  expect(Math.abs(darkHue - lightHue)).toBeLessThan(2);
  expect(Math.abs(darkHue - chromeHue)).toBeLessThan(2);

  expect(tokens).not.toMatch(/--(?:ref|sys)-project-/iu);
  expect(projectSlugs.length).toBeGreaterThan(0);
  for (const slug of projectSlugs) {
    expect(tokens).not.toContain(slug);
  }
});

function expectControlContrast(palette: ReadonlyMap<string, string>, surfaceRole: string): void {
  for (const role of ["--sys-control-border", "--sys-control-border-hover"]) {
    expect(contrastRatio(palette, role, surfaceRole), `${role} on ${surfaceRole}`).toBeGreaterThanOrEqual(3);
  }
}

test.each([
  { name: "light", palette: lightPalette },
  { name: "dark", palette: darkPalette },
])(
  "$name theme meets 4.5:1 text contrast, 3:1 focus and control border contrast, and separates alternating bands",
  ({ palette }) => {
    for (const surface of ["--sys-surface", "--sys-band", "--sys-surface-raised"]) {
      expectTextContrast(palette, surface);
      expectControlContrast(palette, surface);
      expect(contrastRatio(palette, "--sys-focus", surface), `focus on ${surface}`).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(palette, "--sys-accent", surface), `accent on ${surface}`).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrastRatio(palette, "--sys-accent-text", "--sys-accent")).toBeGreaterThanOrEqual(4.5);
    expect(luminance(palette, "--sys-band")).not.toBe(luminance(palette, "--sys-surface"));
    for (const role of ["--sys-chrome-text", "--sys-chrome-muted", "--sys-chrome-accent"]) {
      expect(
        contrastRatio(palette, role, "--sys-chrome-panel"),
        `${role} on --sys-chrome-panel`,
      ).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrastRatio(palette, "--sys-chrome-focus", "--sys-chrome-panel")).toBeGreaterThanOrEqual(3);
  },
);

test("navy bar and footer chrome meet 4.5:1 for text, muted text and accent, 3:1 for focus and borders, and stay navy while dark panel separates from night", () => {
  for (const role of ["--sys-chrome-text", "--sys-chrome-muted", "--sys-chrome-accent"]) {
    expect(contrastRatio(lightPalette, role, "--sys-chrome"), role).toBeGreaterThanOrEqual(4.5);
  }
  expect(contrastRatio(lightPalette, "--sys-chrome-focus", "--sys-chrome")).toBeGreaterThanOrEqual(3);
  expect(contrastRatio(lightPalette, "--sys-chrome-control-border", "--sys-chrome")).toBeGreaterThanOrEqual(3);
  expect([...darkThemeRoles.keys()].filter(fixedChromeRole)).toEqual([]);
  expect(resolveHex(lightPalette, "--sys-chrome-panel")).toBe(resolveHex(lightPalette, "--sys-chrome"));
  expect(luminance(darkPalette, "--sys-chrome-panel")).toBeGreaterThan(luminance(darkPalette, "--sys-surface"));
  expect(contrastRatio(darkPalette, "--sys-chrome-panel", "--sys-surface")).toBeGreaterThan(
    contrastRatio(darkPalette, "--sys-chrome", "--sys-surface"),
  );
  expect(contrastRatio(darkPalette, "--sys-chrome-panel-border", "--sys-surface")).toBeGreaterThan(
    contrastRatio(darkPalette, "--sys-chrome-panel", "--sys-surface"),
  );
});

test("a low-contrast surface or control border fails contrast checks", () => {
  const tooLight = new Map(darkPalette).set("--ref-stone", "#5a6272").set("--sys-surface-raised", "var(--ref-stone)");
  expect(() => expectTextContrast(tooLight, "--sys-surface-raised")).toThrow("--sys-text-muted");
  const lowBorder = new Map(darkPalette).set("--sys-control-border", "var(--ref-steel)");
  expect(() => expectControlContrast(lowBorder, "--sys-surface")).toThrow("--sys-control-border");
});

test("each reference colour is used by the site or the printed resume", () => {
  const resume = readFileSync(new URL("../features/resume/resume.css", import.meta.url), "utf8");
  const illustrations = ["projects/ProjectChapter", "background/Background"]
    .map((name) => readFileSync(new URL(`../features/${name}.module.css`, import.meta.url), "utf8"))
    .join("");
  for (const colour of tokens.match(/--ref-[\w-]+(?=\s*:)/gu) ?? []) {
    expect(tokens + resume + illustrations).toContain(`var(${colour})`);
  }
});
