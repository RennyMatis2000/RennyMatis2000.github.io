import { expect, test, type Locator, type Page, type Route } from "@playwright/test";
import { profile, sections } from "../content";

const [, ...linked] = sections;
const sizes = [
  { width: 1440, height: 900 },
  { width: 1280, height: 720 },
];

async function waitForHydration(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const link = document.querySelector("header nav a");
    return link !== null && Object.keys(link).some((key) => key.startsWith("__reactProps$"));
  });
}

function barLink(page: Page, label: string): Locator {
  return page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: label, exact: true });
}

function sectionHeading(page: Page, label: string): Locator {
  return page.getByRole("region", { name: label, exact: true }).getByRole("heading", { level: 2 });
}

async function expectBelowBar(heading: Locator): Promise<void> {
  await expect
    .poll(() =>
      heading.evaluate((element) => {
        const bar = document.querySelector("header")?.getBoundingClientRect();
        const box = element.getBoundingClientRect();
        return bar !== undefined && box.top >= bar.bottom && box.bottom <= innerHeight;
      }),
    )
    .toBe(true);
}

async function settleAt(page: Page, id: string): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate((target) => {
        const root = document.documentElement;
        const element = document.getElementById(target);
        const pin = element === null ? Number.NaN : Number.parseFloat(getComputedStyle(element).scrollMarginBlockStart);
        const top = element?.getBoundingClientRect().top ?? Number.NaN;
        const atEnd = Math.abs(root.scrollHeight - innerHeight - scrollY) <= 1;
        return Math.abs(top - pin) <= 1 || (atEnd && top > pin);
      }, id),
    )
    .toBe(true);
}

async function holdFontsOfThePage(page: Page, display: "optional" | "block"): Promise<() => Promise<void>> {
  const held: Route[] = [];
  let released = false;
  await page.route("**/*.css", async (route) => {
    const response = await route.fetch();
    const css = await response.text();
    await route.fulfill({ response, body: css.replaceAll("font-display:optional", `font-display:${display}`) });
  });
  await page.route("**/*.woff2", async (route) => {
    if (released) await route.continue();
    else if (route.request().frame().url().includes("#")) held.push(route);
    else await route.abort();
  });
  return async () => {
    released = true;
    expect(held.length, "font requests held").toBeGreaterThan(0);
    await Promise.all(
      held.map(async (route) => {
        await route.continue();
        await (await route.request().response())?.finished();
      }),
    );
  };
}

for (const viewport of sizes) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    test("each bar link jumps to its section, marks itself and focuses the heading, and Back returns", async ({
      page,
    }) => {
      await page.goto("/");
      await waitForHydration(page);

      for (const { id, label } of linked) {
        await barLink(page, label).click();
        await expect(page).toHaveURL(`/#${id}`);
        await settleAt(page, id);
        const heading = sectionHeading(page, label);
        await expect(heading).toBeFocused();
        await expectBelowBar(heading);
        await expect(barLink(page, label)).toHaveAttribute("aria-current", "location");
        await expect(page.getByRole("banner").locator("[aria-current]")).toHaveCount(1);
      }

      await page.goBack();
      const previous = linked.at(-2);
      if (previous === undefined) throw new Error("The bar needs two section links");
      await expect(page).toHaveURL(`/#${previous.id}`);
      await expectBelowBar(sectionHeading(page, previous.label));
    });

    test("the bar and its Contact link stay in view from the page's top to its end", async ({ page }) => {
      await page.goto("/");
      const bar = page.getByRole("banner");
      for (const share of [0, 0.25, 0.5, 0.75, 1]) {
        await page.evaluate((part) => {
          const end = document.documentElement.scrollHeight - innerHeight;
          scrollTo({ top: part * end, behavior: "instant" });
        }, share);
        await expect(bar).toBeInViewport({ ratio: 1 });
        expect(await bar.evaluate((element) => element.getBoundingClientRect().top)).toBe(0);
        await expect(barLink(page, "Contact")).toBeInViewport({ ratio: 1 });
      }
    });

    test("the first project card starts within 1800 px of the page's top", async ({ page }) => {
      await page.goto("/");
      const top = await page
        .getByRole("article")
        .first()
        .evaluate((card) => card.getBoundingClientRect().top + scrollY);
      test.info().annotations.push({ type: "first card top", description: `${top} px` });
      expect(top).toBeLessThanOrEqual(1800);
    });

    test("the page has one h1, one h2 per section after the Intro and no skipped level", async ({ page }) => {
      await page.goto("/");
      const levels = await page
        .locator("h1, h2, h3, h4, h5, h6")
        .evaluateAll((headings) => headings.map((heading) => Number(heading.tagName.slice(1))));
      expect(levels[0]).toBe(1);
      expect(levels.filter((level) => level === 1)).toHaveLength(1);
      for (const [index, level] of levels.entries()) {
        expect(level, `heading ${index + 1}`).toBeLessThanOrEqual((levels[index - 1] ?? 0) + 1);
      }
      await expect(page.getByRole("heading", { level: 2 })).toHaveText(
        linked.map(({ title, accent }) => title + " " + accent),
      );
    });

    test("a load at /#background focuses the Background heading below the bar", async ({ page }) => {
      await page.goto("/#background");
      const heading = sectionHeading(page, "Background");
      await expect(heading).toBeFocused();
      await expectBelowBar(heading);
    });

    for (const address of ["/#background", "/about/"]) {
      test(`a load at ${address} marks Background, not Contact, as the current section`, async ({ page }) => {
        await page.goto(address);
        await expect(page).toHaveURL("/#background");
        await waitForHydration(page);
        await settleAt(page, "background");
        await expectBelowBar(sectionHeading(page, "Background"));
        await expect(barLink(page, "Background")).toHaveAttribute("aria-current", "location");
        await expect(barLink(page, "Contact")).not.toHaveAttribute("aria-current");
        await expect(page.getByRole("banner").locator("[aria-current]")).toHaveCount(1);
        const offEnd = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight - scrollY);
        test.info().annotations.push({ type: "scroll left below Background", description: `${offEnd} px` });
        expect(offEnd).toBeGreaterThan(1);
      });
    }

    test("footer section links jump to their sections and focus their headings below the bar", async ({ page }) => {
      await page.goto("/");
      await waitForHydration(page);
      await page.waitForFunction(() => {
        const link = document.querySelector("footer a");
        return link !== null && Object.keys(link).some((key) => key.startsWith("__reactProps$"));
      });
      const footer = page.getByRole("contentinfo");
      const footerNav = footer.getByRole("navigation", { name: "Footer" });

      for (const { id, label } of linked) {
        await footerNav.getByRole("link", { name: label, exact: true }).click();
        await expect(page).toHaveURL(`/#${id}`);
        await settleAt(page, id);
        const heading = sectionHeading(page, label);
        await expect(heading).toBeFocused();
        await expectBelowBar(heading);
      }

      await footer.getByRole("link", { name: profile.name, exact: true }).click();
      await expect(page).toHaveURL("/#intro");
      const nameHeading = page.getByRole("heading", { level: 1, name: profile.name });
      await expect(nameHeading).toBeFocused();
      await expectBelowBar(nameHeading);
    });
  });
}

const redirects = [
  { path: "/about/", id: "background", label: "Background" },
  { path: "/contact/", id: "contact", label: "Contact" },
] as const;

for (const javaScriptEnabled of [true, false]) {
  test.describe(`old addresses with JavaScript ${javaScriptEnabled ? "on" : "off"}`, () => {
    test.use({ viewport: { width: 1440, height: 900 }, javaScriptEnabled });

    for (const { path, id, label } of redirects) {
      test(`${path} lands on #${id}`, async ({ page }) => {
        await page.goto(path);
        await expect(page).toHaveURL(`/#${id}`);
        const heading = sectionHeading(page, label);
        await expectBelowBar(heading);
        if (javaScriptEnabled) await expect(heading).toBeFocused();
      });
    }
  });

  for (const display of ["optional", "block"] as const) {
    const title = `loads with the fonts held until after the jump, font-display ${display}, JavaScript ${javaScriptEnabled ? "on" : "off"}`;
    test.describe(title, () => {
      test.use({ viewport: { width: 1440, height: 900 }, javaScriptEnabled });
      test.skip(
        ({ browserName }) => display === "block" && browserName === "chromium",
        "Chromium holds its first render for preloaded optional fonts and never applies one that misses it",
      );

      for (const { id, label } of linked) {
        const redirect = redirects.find((entry) => entry.id === id);
        const addresses = redirect === undefined ? [`/#${id}`] : [`/#${id}`, redirect.path];
        for (const address of addresses) {
          test(`${address} ends with the ${label} heading below the bar`, async ({ page }) => {
            const release = await holdFontsOfThePage(page, display);
            await page.goto(address, { waitUntil: "commit" });
            await expect(page).toHaveURL(`/#${id}`);
            await settleAt(page, id);
            await release();
            await expect.poll(() => page.evaluate(() => document.fonts.status)).toBe("loaded");
            const heading = sectionHeading(page, label);
            await expectBelowBar(heading);
            if (javaScriptEnabled) await expect(heading).toBeFocused();
          });
        }
      }
    });
  }
}
