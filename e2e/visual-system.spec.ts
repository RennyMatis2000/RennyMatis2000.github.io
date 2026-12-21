import { readFile, stat } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { projects, copyrightLine, profile, sections } from "../content";
import { stubDemoVideo } from "./demo-video";

const preloadedFontBudgetBytes = 180_000;

const navy = "rgb(15, 27, 45)";
const white = "rgb(255, 255, 255)";
const night = "rgb(18, 22, 31)";
const slate = "rgb(32, 38, 50)";
const [intro, ...laterSections] = sections;

async function waitForTopBarHydration(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const link = document.querySelector("header nav a");
    return link !== null && Object.keys(link).some((key) => key.startsWith("__reactProps$"));
  });
}

async function installNoFlashProbe(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const record: {
      readonly themes: string[];
      domContentLoadedTheme: string | null;
      domContentLoadedBg: string | null;
      firstFrameBg: string | null;
    } = {
      themes: [],
      domContentLoadedTheme: null,
      domContentLoadedBg: null,
      firstFrameBg: null,
    };
    Object.defineProperty(window, "__themeProbe", { value: record, configurable: true });
    const observer = new MutationObserver(() => {
      const theme = document.documentElement?.dataset.theme;
      if (theme !== undefined) record.themes.push(theme);
    });
    observer.observe(document, { subtree: true, attributes: true, attributeFilter: ["data-theme"] });
    document.addEventListener("DOMContentLoaded", () => {
      record.domContentLoadedTheme = document.documentElement.dataset.theme ?? null;
      record.domContentLoadedBg = getComputedStyle(document.body).backgroundColor;
      requestAnimationFrame(() => {
        record.firstFrameBg = getComputedStyle(document.body).backgroundColor;
        observer.disconnect();
      });
    });
  });
}

async function readNoFlashProbe(page: Page): Promise<{
  readonly themes: readonly string[];
  readonly domContentLoadedTheme: string | null;
  readonly domContentLoadedBg: string | null;
  readonly firstFrameBg: string | null;
}> {
  await page.waitForFunction(() => {
    const probe = Reflect.get(window, "__themeProbe");
    return typeof probe === "object" && probe !== null && Reflect.get(probe, "firstFrameBg") !== null;
  });
  return page.evaluate(() => {
    const probe = Reflect.get(window, "__themeProbe");
    if (typeof probe !== "object" || probe === null) throw new Error("Missing theme probe");
    return {
      themes: Array.isArray(Reflect.get(probe, "themes")) ? [...Reflect.get(probe, "themes")] : [],
      domContentLoadedTheme:
        typeof Reflect.get(probe, "domContentLoadedTheme") === "string"
          ? String(Reflect.get(probe, "domContentLoadedTheme"))
          : null,
      domContentLoadedBg:
        typeof Reflect.get(probe, "domContentLoadedBg") === "string"
          ? String(Reflect.get(probe, "domContentLoadedBg"))
          : null,
      firstFrameBg:
        typeof Reflect.get(probe, "firstFrameBg") === "string" ? String(Reflect.get(probe, "firstFrameBg")) : null,
    };
  });
}

test.describe("fonts and typography", () => {
  test.use({ viewport: { width: 1440, height: 900 }, colorScheme: "light" });

  test("serves only the approved font files and computes the right type on every surface without synthesis", async ({
    page,
  }) => {
    const fontResponses: { url: string; status: number }[] = [];
    page.on("response", (response) => {
      const url = response.url();
      if (/\.woff2(?:$|\?)/i.test(url) || response.request().resourceType() === "font") {
        fontResponses.push({ url, status: response.status() });
      }
    });

    await page.goto("/");
    await page.evaluate(() => document.fonts.ready.then(() => undefined));

    expect(fontResponses.length).toBeGreaterThan(0);
    for (const response of fontResponses) {
      expect(response.status, response.url).toBe(200);
      expect(response.url).toMatch(/^http:\/\/127\.0\.0\.1:\d+\//);
      expect(response.url.toLowerCase()).not.toContain("figtree");
    }

    const fontFaces = await page.evaluate(() => {
      const faces: { family: string; style: string; weight: string; src: string }[] = [];
      for (const sheet of Array.from(document.styleSheets)) {
        let rules: CSSRuleList;
        try {
          rules = sheet.cssRules;
        } catch {
          continue;
        }
        for (const rule of Array.from(rules)) {
          if (rule instanceof CSSFontFaceRule) {
            faces.push({
              family: rule.style.getPropertyValue("font-family").replaceAll(/["']/g, "").trim(),
              style: rule.style.getPropertyValue("font-style").trim() || "normal",
              weight: rule.style.getPropertyValue("font-weight").trim() || "400",
              src: rule.style.getPropertyValue("src"),
            });
          }
        }
      }
      return faces;
    });

    const requestedFiles = new Set(
      fontResponses.map((response) => new URL(response.url).pathname.split("/").at(-1) ?? ""),
    );
    const requestedFaces = fontFaces.filter((face) => [...requestedFiles].some((file) => face.src.includes(file)));

    expect(fontFaces.some((face) => /figtree/i.test(face.family))).toBe(false);
    expect(requestedFaces.some((face) => /figtree/i.test(face.family))).toBe(false);

    const requestedNewsreader = requestedFaces.filter((face) => /newsreader/i.test(face.family));
    expect(requestedNewsreader.length).toBeGreaterThan(0);
    for (const face of requestedNewsreader) {
      const isItalic = face.style === "italic";
      const isUpright500 = face.style === "normal" && face.weight === "500";
      expect(isItalic || isUpright500, `Newsreader face ${face.style} ${face.weight}`).toBe(true);
    }

    const requestedMono = requestedFaces.filter((face) => /ibm plex mono/i.test(face.family));
    expect(requestedMono).toHaveLength(0);

    const builtHtml = await readFile("out/index.html", "utf8");
    const preloadedFonts = [...builtHtml.matchAll(/<link\s+rel="preload"\s+href="([^"]+\.woff2)"\s+as="font"/gu)].map(
      (match) => match[1] ?? "",
    );
    const preloadedNames = new Set(preloadedFonts.map((href) => href.split("/").at(-1) ?? ""));
    for (const file of requestedFiles) {
      expect(preloadedNames.has(file), `${file} is preloaded in out/index.html`).toBe(true);
    }
    let preloadedBytes = 0;
    for (const href of preloadedFonts) {
      preloadedBytes += (await stat(`out${href}`)).size;
    }
    expect(preloadedBytes, "preloaded font byte budget").toBeLessThanOrEqual(preloadedFontBudgetBytes);

    const computed = await page.evaluate(() => {
      const pick = (selector: string | Element) => {
        const element = typeof selector === "string" ? document.querySelector(selector) : selector;
        if (element === null) throw new Error(`Missing element ${selector}`);
        const style = getComputedStyle(element);
        return {
          family: style.fontFamily,
          style: style.fontStyle,
          weight: style.fontWeight,
          size: Number.parseFloat(style.fontSize),
          lineHeight: Number.parseFloat(style.lineHeight),
          letterSpacing: style.letterSpacing,
          textTransform: style.textTransform,
        };
      };
      return {
        body: pick("body"),
        barName: pick("header a"),
        introH1: pick("#intro h1"),
        introClaim: pick("#intro p"),
        rowNotes: Array.from(document.querySelectorAll("#projects [data-project-row] [data-note-for]"), pick),
        coverFigure: pick("#intro [data-cover-figures] li"),
        sectionH2: pick("#projects h2"),
        contactPrompt: pick("#contact [data-contact-buttons]"),
        contactDetail: pick("#contact p"),
        chapterTitle: pick("[data-card] h3"),
        chapterCopy: pick("[data-card] p"),
        footerText: pick("footer p"),
      };
    });

    expect(computed.body.family).toMatch(/Schibsted Grotesk/i);
    expect(computed.body.size).toBeGreaterThanOrEqual(16);
    expect(computed.body.lineHeight / computed.body.size).toBeGreaterThanOrEqual(1.4);
    expect(computed.body.lineHeight / computed.body.size).toBeLessThanOrEqual(1.65);

    expect(computed.barName.family).toMatch(/Schibsted Grotesk/i);
    expect(computed.sectionH2.family).toMatch(/Schibsted Grotesk/i);
    expect(computed.contactPrompt.family).toMatch(/Schibsted Grotesk/i);
    expect(computed.contactDetail.family).toMatch(/Schibsted Grotesk/i);
    expect(computed.footerText.family).toMatch(/Schibsted Grotesk/i);

    expect(computed.introH1.family).toMatch(/Schibsted Grotesk/i);
    expect(computed.introH1.weight).toBe("800");
    expect(computed.introH1.lineHeight / computed.introH1.size).toBeGreaterThanOrEqual(0.85);
    expect(computed.introH1.lineHeight / computed.introH1.size).toBeLessThanOrEqual(0.98);
    expect(Number.parseFloat(computed.introH1.letterSpacing)).toBeLessThan(0);

    expect(computed.introClaim.family).toMatch(/Newsreader/i);
    expect(computed.introClaim.style).toBe("italic");
    expect(Number(computed.introClaim.weight)).toBe(350);
    expect(computed.introClaim.size).toBeGreaterThanOrEqual(32);
    expect(computed.introClaim.size).toBeLessThanOrEqual(36);

    expect(computed.rowNotes).toHaveLength(projects.filter(({ repo }) => repo.visibility === "private").length);
    for (const note of computed.rowNotes) {
      expect(note.family).toBe(computed.body.family);
      expect(note.textTransform).toBe("none");
      expect(["normal", "0px"]).toContain(note.letterSpacing);
    }
    expect(computed.coverFigure.family).toBe(computed.body.family);
    const rowFamilies = await page
      .locator("[data-project-row] *, [data-cover-figures] *")
      .evaluateAll((elements) => [...new Set(elements.map((element) => getComputedStyle(element).fontFamily))]);
    expect(rowFamilies).toEqual([computed.body.family]);

    expect(computed.chapterTitle.family).toMatch(/Newsreader/i);
    expect(computed.chapterTitle.style).toBe("normal");
    expect(computed.chapterTitle.weight).toBe("500");

    expect(computed.chapterCopy.family).toMatch(/Public Sans/i);

    const cardMonoCount = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll("[data-card] *"));
      return cards.filter((element) => /mono/i.test(getComputedStyle(element).fontFamily)).length;
    });
    expect(cardMonoCount).toBe(0);

    const synthesized = await page.evaluate(() => {
      const loaded = Array.from(document.fonts).filter((face) => face.status === "loaded");
      const weightMatches = (faceWeight: string, weight: number): boolean => {
        const parts = faceWeight.trim().split(/\s+/).map(Number);
        if (parts.length === 2 && parts[0] !== undefined && parts[1] !== undefined) {
          return weight >= parts[0] && weight <= parts[1];
        }
        return parts[0] === weight;
      };
      const problems: string[] = [];
      for (const element of Array.from(document.querySelectorAll("header *, main *, footer *"))) {
        const hasOwnText = Array.from(element.childNodes).some(
          (node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim() !== "",
        );
        if (!hasOwnText) continue;
        const style = getComputedStyle(element);
        if (style.display === "none" || style.visibility === "hidden") continue;
        const primary = (style.fontFamily.split(",")[0] ?? "").replaceAll(/["']/g, "").trim();
        const weight = Number(style.fontWeight);
        const matched = loaded.some(
          (face) =>
            face.family.replaceAll(/["']/g, "").trim() === primary &&
            face.style === style.fontStyle &&
            weightMatches(face.weight, weight),
        );
        if (!matched) problems.push(`${element.tagName}:${primary}:${style.fontStyle}:${weight}`);
      }
      return problems;
    });
    expect(synthesized).toEqual([]);
  });
});

test.describe("light device theme switching and persistence", () => {
  test.use({ viewport: { width: 1440, height: 900 }, colorScheme: "light" });

  test("first visit is white with a navy bar and footer, Dark switches content only, and reload has no light frame", async ({
    page,
  }) => {
    await page.goto("/");
    await waitForTopBarHydration(page);

    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(page.locator("body")).toHaveCSS("background-color", white);
    await expect(page.getByRole("banner")).toHaveCSS("background-color", navy);
    await expect(page.getByRole("contentinfo")).toHaveCSS("background-color", navy);

    await page.getByRole("banner").getByRole("button", { name: "Dark theme" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.locator("body")).toHaveCSS("background-color", night);
    await expect(page.getByRole("banner")).toHaveCSS("background-color", navy);
    await expect(page.getByRole("contentinfo")).toHaveCSS("background-color", navy);

    await installNoFlashProbe(page);
    await page.reload();
    await waitForTopBarHydration(page);

    const probe = await readNoFlashProbe(page);
    expect(probe.domContentLoadedTheme).toBe("dark");
    expect(probe.domContentLoadedBg).toBe(night);
    expect(probe.firstFrameBg).toBe(night);
    expect(probe.themes).not.toContain("light");
    await expect(page.locator("body")).toHaveCSS("background-color", night);
    await expect(page.getByRole("banner")).toHaveCSS("background-color", navy);
    await expect(page.getByRole("contentinfo")).toHaveCSS("background-color", navy);
  });
});

test.describe("dark device first visit and switching to light", () => {
  test.use({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });

  test("first visit follows dark system preference and switching to Light survives reload with no dark frame", async ({
    page,
  }) => {
    await page.goto("/");
    await waitForTopBarHydration(page);

    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.locator("body")).toHaveCSS("background-color", night);
    await expect(page.getByRole("banner")).toHaveCSS("background-color", navy);
    await expect(page.getByRole("contentinfo")).toHaveCSS("background-color", navy);

    await page.getByRole("banner").getByRole("button", { name: "Light theme" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(page.locator("body")).toHaveCSS("background-color", white);

    await installNoFlashProbe(page);
    await page.reload();
    await waitForTopBarHydration(page);

    const probe = await readNoFlashProbe(page);
    expect(probe.domContentLoadedTheme).toBe("light");
    expect(probe.domContentLoadedBg).toBe(white);
    expect(probe.firstFrameBg).toBe(white);
    expect(probe.themes).not.toContain("dark");
  });
});

test.describe("phone theme control and claim size", { tag: "@phone" }, () => {
  test.use({ viewport: { width: 390, height: 844 }, colorScheme: "light" });

  test("the phone menu switches to Dark, keeps navy chrome, survives reload with no flash, and sizes the claim", async ({
    page,
  }) => {
    await page.goto("/");
    await waitForTopBarHydration(page);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));

    const claimSize = await page
      .locator("#intro p")
      .first()
      .evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize));
    expect(claimSize).toBeGreaterThanOrEqual(24);
    expect(claimSize).toBeLessThanOrEqual(26);

    await expect(page.locator("body")).toHaveCSS("background-color", white);
    const menu = page.getByRole("banner").getByRole("button", { name: "Menu" });
    await menu.click();
    await page.getByRole("navigation", { name: "Sections" }).getByRole("button", { name: "Dark theme" }).click();

    await expect(menu).toHaveAttribute("aria-expanded", "false");
    await expect(menu).toBeFocused();
    await expect(page.locator("body")).toHaveCSS("background-color", night);
    await expect(page.getByRole("banner")).toHaveCSS("background-color", navy);
    await expect(page.getByRole("contentinfo")).toHaveCSS("background-color", navy);
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const bar = document.querySelector("header");
          const heading = document.querySelector("#projects h2");
          if (bar === null || heading === null) return false;
          const rect = heading.getBoundingClientRect();
          return rect.top >= bar.getBoundingClientRect().bottom - 1 && rect.bottom <= window.innerHeight;
        }),
      )
      .toBe(true);

    await installNoFlashProbe(page);
    await page.reload();
    await waitForTopBarHydration(page);

    const probe = await readNoFlashProbe(page);
    expect(probe.domContentLoadedTheme).toBe("dark");
    expect(probe.domContentLoadedBg).toBe(night);
    expect(probe.firstFrameBg).toBe(night);
  });

  test("switching theme from the phone menu further down the page closes the sheet without scrolling", async ({
    page,
  }) => {
    await page.goto("/");
    await waitForTopBarHydration(page);

    await page.locator("#skills").scrollIntoViewIfNeeded();
    await expect
      .poll(async () =>
        page.evaluate(
          () =>
            new Promise<boolean>((resolve) => {
              const start = window.scrollY;
              requestAnimationFrame(() =>
                requestAnimationFrame(() => resolve(start > 0 && Math.abs(window.scrollY - start) < 1)),
              );
            }),
        ),
      )
      .toBe(true);
    const before = await page.evaluate(() => window.scrollY);

    const menu = page.getByRole("banner").getByRole("button", { name: "Menu" });
    await menu.click();
    await expect(menu).toHaveAttribute("aria-expanded", "true");
    await page.getByRole("navigation", { name: "Sections" }).getByRole("button", { name: "Dark theme" }).click();

    await expect(menu).toHaveAttribute("aria-expanded", "false");
    await expect(menu).toBeFocused();
    await expect(page.locator("body")).toHaveCSS("background-color", night);
    await page.evaluate(
      () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    );
    const after = await page.evaluate(() => window.scrollY);
    expect(Math.abs(after - before)).toBeLessThanOrEqual(2);
  });
});

for (const { width, height, gap, tag } of [
  { width: 2560, height: 1215, gap: 48, tag: [] },
  { width: 1440, height: 900, gap: 48, tag: [] },
  { width: 1280, height: 720, gap: 48, tag: [] },
  { width: 390, height: 844, gap: 32, tag: ["@phone"] },
]) {
  test.describe(`section spacing at ${width}x${height}`, { tag }, () => {
    test.use({ viewport: { width, height } });

    test("the content follows each opening at a steady distance", async ({ page }) => {
      await page.goto("/");
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      for (const id of ["skills", "background", "contact"]) {
        const distance = await page.locator(`#${id} h2`).evaluate((heading) => {
          const opening = heading.parentElement;
          const last = opening?.lastElementChild;
          const content = opening?.nextElementSibling;
          if (!last || !content) throw new Error("Missing opening or section content");
          return content.getBoundingClientRect().top - last.getBoundingClientRect().bottom;
        });
        expect(distance, id).toBeCloseTo(id === "contact" ? 32 : gap, 0);
      }
    });
  });
}

test.describe("section openings, alternating bands and footer", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  for (const colorScheme of ["light", "dark"] as const) {
    test(`sections open with their label above the h2, alternate bands, and footer matches chrome in ${colorScheme}`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto("/");

      for (const section of laterSections) {
        const region = page.locator(`#${section.id}`);
        const heading = region.getByRole("heading", {
          level: 2,
          name: section.title + " " + section.accent,
          exact: true,
        });
        await expect(heading).toHaveAttribute("tabindex", "-1");
        const lead = "lead" in section && typeof section.lead === "string" ? section.lead : undefined;
        const hasLead = lead !== undefined && lead.trim() !== "";
        if (hasLead) {
          await expect(region.getByText(lead, { exact: true })).toBeVisible();
        }
        const openingChildren = await heading.evaluate((element) => {
          const parent = element.parentElement;
          return parent === null ? [] : Array.from(parent.children, (child) => child.tagName);
        });
        expect(openingChildren).toEqual(hasLead ? ["P", "H2", "P"] : ["P", "H2"]);
        const label = heading.locator("xpath=preceding-sibling::p");
        await expect(label).toHaveText(section.label);
        await expect(label).toBeVisible();
      }

      const backgrounds = await page.evaluate(
        (ids) =>
          ids.map((id) => {
            const element = document.getElementById(id);
            return element === null ? "" : getComputedStyle(element).backgroundColor;
          }),
        sections.map(({ id }) => id),
      );
      for (let i = 1; i < backgrounds.length; i += 1) {
        expect(backgrounds[i], `section ${i} differs from section ${i - 1}`).not.toBe(backgrounds[i - 1]);
      }

      await expect(page.locator("html")).toHaveAttribute("data-cover-paired", "");
      await expect(page.locator("#intro [data-cover-art]")).toHaveCSS("background-color", navy);
      await expect(page.locator("#intro [data-cover-figures]")).toHaveCSS("background-color", navy);
      await expect(page.locator("#intro [data-cover-figures]")).toBeVisible();
      await expect(page.locator("[data-project-row]")).toHaveAttribute("data-ready", "");
      await page.locator("[data-explore]").click();
      const currentCard = page.locator("[data-project-row] [data-slide]:not([inert]) > a");
      await expect(currentCard).toBeInViewport();
      await expect(currentCard).toHaveCSS("background-color", colorScheme === "dark" ? slate : white);
      await expect(page.locator("body")).toHaveCSS("background-color", colorScheme === "dark" ? night : white);

      const footer = page.getByRole("contentinfo");
      await expect(footer).toHaveCSS("background-color", navy);
      await expect(footer.getByRole("link", { name: profile.name })).toHaveAttribute("href", `#${intro.id}`);
      const footerNav = footer.getByRole("navigation", { name: "Footer" });
      await expect(footerNav.getByRole("link")).toHaveCount(laterSections.length);
      for (const { id, label } of laterSections) {
        await expect(footerNav.getByRole("link", { name: label, exact: true })).toHaveAttribute("href", `#${id}`);
      }
      await expect(footer.locator("[data-footer-links] a")).toHaveText(["Email", "LinkedIn", "GitHub", "Resume"]);
      await expect(footer.getByText(copyrightLine, { exact: true })).toBeVisible();
    });
  }
});

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`without JavaScript in ${colorScheme} mode`, () => {
    test.use({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false, colorScheme });

    test("follows the system theme and hides the theme control", async ({ page }) => {
      await page.goto("/");
      await expect(page.locator("body")).toHaveCSS("background-color", colorScheme === "dark" ? night : white);
      await expect(page.getByRole("banner")).toHaveCSS("background-color", navy);
      await expect(page.getByRole("contentinfo")).toHaveCSS("background-color", navy);
      await expect(page.getByRole("banner").getByRole("button", { name: /dark|light/i })).toHaveCount(0);
    });
  });
}

test.describe("arrows on links that leave the page", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("new-tab and resume links point out, project links forward, Back to projects back, Explore my work down, and nothing else has one", async ({
    page,
  }) => {
    const arrowOf = (selector: string) =>
      page
        .locator(selector)
        .evaluateAll((links) =>
          links.map((link) => link.querySelector("[data-link-arrow]")?.getAttribute("data-link-arrow") ?? "none"),
        );

    await page.goto("/");
    const outward = await arrowOf('a[target="_blank"], a[href$=".pdf"]');
    expect(outward.length).toBeGreaterThanOrEqual(10);
    expect(new Set(outward)).toEqual(new Set(["out"]));
    const forward = await arrowOf('[data-actions] a[href^="/projects/"], #skills h4 a[href^="/projects/"]');
    expect(forward).toHaveLength(2 * projects.length + projects.filter((project) => project.demoEmbedUrl).length);
    expect(new Set(forward)).toEqual(new Set(["forward"]));
    expect(new Set(await arrowOf('a[href^="mailto:"]'))).toEqual(new Set(["none"]));
    await expect(page.locator("button [data-link-arrow]")).toHaveCount(0);
    await expect(
      page.locator('a[href^="#"]:not([data-explore]) [data-link-arrow], a[href^="/#"] [data-link-arrow]'),
    ).toHaveCount(0);
    expect(await arrowOf("[data-explore]")).toEqual(["down"]);

    const firstProject = await page.locator('a[aria-label^="Read project details"]').first().getAttribute("href");
    await stubDemoVideo(page);
    await page.goto(firstProject ?? "/");
    const back = page.getByRole("link", { name: "Back to projects" });
    await expect(back).toHaveCount(2);
    expect(
      await back.evaluateAll((links) => links.map((link) => link.firstElementChild?.getAttribute("data-link-arrow"))),
    ).toEqual(["back", "back"]);
  });
});
