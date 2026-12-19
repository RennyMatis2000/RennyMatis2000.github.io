import { expect, test, type Locator, type Page } from "@playwright/test";
import { contactClosing, contactLinks, profile, projects, sections, profileAvailability } from "../content";

const phone = { width: 390, height: 844 };
const desktop = { width: 1440, height: 900 };
const narrowest = { width: 320, height: 640 };
const [, ...linked] = sections;
const menuLinks = [...linked.map(({ label }) => label), contactLinks.resume.accessibleName];

async function expectReadingOrder(page: Page, interactive = false): Promise<void> {
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(profile.name);
  const headings = interactive ? "header, main :is(h1, h2, h3):not(#skills-groups)" : "header, main :is(h1, h2, h3)";
  const bounds = await page.locator(headings).evaluateAll((elements) =>
    elements.map((element) => {
      const { top, bottom, height, left, right } = element.getBoundingClientRect();
      return { top, bottom, height, left, right };
    }),
  );
  for (const [index, box] of bounds.entries()) {
    expect(box.height).toBeGreaterThan(0);
    const previous = bounds[index - 1];
    const besidePrevious =
      previous !== undefined && Math.abs(box.top - previous.top) <= 1 && box.left >= previous.right - 1;
    if (!besidePrevious) expect(box.top).toBeGreaterThanOrEqual(previous?.bottom ?? 0);
  }

  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 2 })).toHaveText(
    linked.map(({ title, accent }) => title + " " + accent),
  );
  for (const project of projects) {
    const article = main.getByRole("article", { name: project.title });
    const image = article.getByRole("img", { name: project.image.alt, exact: true });
    await expect(image).toBeVisible();
    await expect(image).toHaveAttribute("src", project.image.src);
    await expect(article.locator("figcaption")).toContainText(project.outcome.label);
    await expect(article.getByText(project.cardQuestion)).toBeVisible();
    const links = [`/projects/${project.slug}/`, ...(project.repo.visibility === "public" ? [project.repo.url] : [])];
    await expect(article.getByRole("link")).toHaveCount(links.length);
    for (const [position, href] of links.entries()) {
      await expect(article.getByRole("link").nth(position)).toHaveAttribute("href", href);
    }
    await expect(article.locator("[data-step] strong")).toHaveText(project.stages.map((stage) => stage.label));
    for (const step of await article.locator("[data-step]").all()) await expect(step).toHaveCSS("opacity", "1");
  }
  const skills = main.getByRole("region", { name: "Skills", exact: true });
  await expect(skills.getByRole("heading", { level: 3 })).toHaveText(
    interactive ? ["Tools by project"] : ["Tools by project", "Skill groups"],
  );
  const background = main.getByRole("region", { name: "Background", exact: true });
  await expect(background.getByRole("heading", { level: 3 })).toHaveText(["Education", "Roles"]);
  const contact = main.getByRole("region", { name: "Contact", exact: true });
  await expect(contact.getByText(profileAvailability, { exact: true })).toBeVisible();
  await expect(contact.getByRole("link", { name: contactLinks.email.accessibleName })).toHaveAttribute(
    "href",
    contactClosing.emailHref,
  );

  await page.keyboard.press("End");
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollHeight - innerHeight - scrollY))
    .toBeLessThanOrEqual(1);
  await expect(page.getByRole("contentinfo").getByRole("link").last()).toBeInViewport({ ratio: 1 });
}

async function waitForHydration(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const button = document.querySelector("header button");
    const cards = document.querySelectorAll("[data-card]");
    const lastCard = cards.item(cards.length - 1);
    return (
      button !== null &&
      lastCard !== null &&
      document.querySelector("header[data-menu-ready]") !== null &&
      Object.keys(button).some((key) => key.startsWith("__reactProps$")) &&
      Object.keys(lastCard).some((key) => key.startsWith("__reactProps$"))
    );
  });
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(undefined))));
}

function menuButton(page: Page): Locator {
  return page.getByRole("banner").getByRole("button", { name: "Menu", includeHidden: true });
}

function navLink(page: Page, label: string): Locator {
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

async function expectFocusUsable(page: Page): Promise<void> {
  expect(
    await page.evaluate(() => {
      const active = document.activeElement;
      return (
        active !== null && active.checkVisibility({ visibilityProperty: true }) && active.closest("[inert]") === null
      );
    }),
    "focus is on a rendered, non-inert element",
  ).toBe(true);
}

async function expectFocusInMenu(page: Page): Promise<void> {
  expect(
    await page.evaluate(() => {
      const active = document.activeElement;
      return active !== null && (active.matches("header button") || active.closest("header nav") !== null);
    }),
    "focus is on the Menu button or a menu link",
  ).toBe(true);
  await expectFocusUsable(page);
}

async function openMenu(page: Page): Promise<void> {
  await menuButton(page).click();
  await expect(menuButton(page)).toHaveAttribute("aria-expanded", "true");
  await expect(navLink(page, menuLinks[0] ?? "")).toBeFocused();
}

async function expectClosed(page: Page): Promise<void> {
  await expect(menuButton(page)).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator("[inert]:not([data-slide])")).toHaveCount(0);
}

async function frames(page: Page, count: number): Promise<string[]> {
  return page.evaluate(
    (count) =>
      new Promise<string[]>((resolve) => {
        const samples: string[] = [];
        const sample = (): void => {
          const bar = document.querySelector("header");
          const button = bar?.querySelector("button");
          samples.push(
            JSON.stringify([
              bar?.getBoundingClientRect(),
              button === null || button === undefined ? "" : getComputedStyle(button).display,
              button?.getAttribute("aria-expanded"),
              document.activeElement?.textContent,
            ]),
          );
          if (samples.length < count) requestAnimationFrame(sample);
          else resolve(samples);
        };
        requestAnimationFrame(sample);
      }),
    count,
  );
}

async function countFocusins(page: Page): Promise<() => Promise<number>> {
  await page.evaluate(() => {
    const root = document.documentElement;
    root.dataset.focusins = "0";
    document.addEventListener("focusin", () => {
      root.dataset.focusins = String(Number(root.dataset.focusins) + 1);
    });
  });
  return async () => {
    await frames(page, 10);
    return page.evaluate(() => Number(document.documentElement.dataset.focusins));
  };
}

function centre(target: Locator): () => Promise<{ x: number; y: number }> {
  return async () => {
    const box = await target.boundingBox();
    return { x: (box?.x ?? 0) + (box?.width ?? 0) / 2, y: (box?.y ?? 0) + (box?.height ?? 0) / 2 };
  };
}

function outsideTargets(page: Page): Record<string, () => Promise<{ x: number; y: number }>> {
  const bar = page.getByRole("banner");
  const name = bar.getByRole("link", { name: profile.name, includeHidden: true });
  return {
    "the inert name link": centre(name),
    "the Intro's inert Resume link": centre(
      page
        .getByRole("main")
        .getByRole("link", { name: contactLinks.resume.accessibleName, includeHidden: true })
        .first(),
    ),
    "the bar's blank space": async () => {
      const left = await name.boundingBox();
      const button = await menuButton(page).boundingBox();
      const start = (left?.x ?? 0) + (left?.width ?? 0);
      return { x: (start + (button?.x ?? 0)) / 2, y: (button?.y ?? 0) + (button?.height ?? 0) / 2 };
    },
    "the sheet's padding": async () => {
      const box = await page.getByRole("navigation", { name: "Sections" }).boundingBox();
      return { x: (box?.x ?? 0) + 4, y: (box?.y ?? 0) + (box?.height ?? 0) - 4 };
    },
    "the inert page": async () => ({ x: phone.width / 2, y: phone.height - 40 }),
  };
}

async function expectOnlyCloses(page: Page, where: string, press: () => Promise<void>): Promise<void> {
  const url = page.url();
  const followed = await page.evaluateHandle(() => {
    const controls: string[] = [];
    addEventListener("click", (event) => {
      const control = event.target instanceof Element ? event.target.closest("a, button") : null;
      if (!event.defaultPrevented && control !== null) controls.push(control.outerHTML);
    });
    return controls;
  });
  await press();
  await expectClosed(page);
  await frames(page, 2);
  expect(await followed.jsonValue(), `controls the press on ${where} followed`).toEqual([]);
  expect(page.url(), `after ${where}`).toBe(url);
  await expect(menuButton(page), `after ${where}`).toBeFocused();
  await expectFocusUsable(page);
}

test.describe("on a phone", { tag: "@phone" }, () => {
  test.use({ viewport: phone });

  test("the page reads top to bottom and End reaches its last content", async ({ page }) => {
    await page.goto("/");
    await expectReadingOrder(page, true);
  });

  test("the Menu button takes the links' place and opens the section and Resume links", async ({ page }) => {
    await page.goto("/");
    await waitForHydration(page);
    await expect(menuButton(page)).toBeVisible();
    await expect(menuButton(page)).toHaveAttribute("aria-expanded", "false");
    for (const label of menuLinks) await expect(navLink(page, label)).toBeHidden();

    await openMenu(page);
    for (const label of menuLinks) await expect(navLink(page, label)).toBeVisible();
    await expect(navLink(page, contactLinks.resume.accessibleName)).toHaveAttribute("href", contactLinks.resume.href);
    const bar = await page.getByRole("banner").boundingBox();
    const sheet = await page.getByRole("navigation", { name: "Sections" }).boundingBox();
    expect(sheet?.y).toBeGreaterThanOrEqual((bar?.y ?? 0) + (bar?.height ?? 0) - 1);
  });

  test("Rule 2 FocusStaysInMenu: Tab from the last link and Shift+Tab from the button stay inside the open menu", async ({
    page,
  }) => {
    await page.goto("/");
    await waitForHydration(page);
    await openMenu(page);
    const last = navLink(page, menuLinks.at(-1) ?? "");
    await last.focus();
    await page.keyboard.press("Tab");
    await expect(menuButton(page)).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(last).toBeFocused();

    for (const key of ["Tab", "Shift+Tab"]) {
      for (let step = 0; step <= menuLinks.length; step += 1) {
        await page.keyboard.press(key);
        await expectFocusInMenu(page);
      }
    }
    await expect(menuButton(page)).toHaveAttribute("aria-expanded", "true");
  });

  test("Rule 4 FocusNeverLost: every step, and a click on the inert bar or the sheet's padding, leaves focus usable", async ({
    page,
  }) => {
    await page.goto("/");
    await waitForHydration(page);
    for (const [where, point] of Object.entries(outsideTargets(page))) {
      await openMenu(page);
      await expectFocusUsable(page);
      await page.keyboard.press("Tab");
      await expectFocusUsable(page);
      await page.keyboard.press("Shift+Tab");
      await expectFocusUsable(page);
      await expectOnlyCloses(page, where, async () => {
        const { x, y } = await point();
        await page.mouse.click(x, y);
      });
    }
    await openMenu(page);
    await expectOnlyCloses(page, "a right-click on the inert page", async () => {
      await page.mouse.click(phone.width / 2, phone.height - 40, { button: "right" });
    });
    await openMenu(page);
    await page.keyboard.press("Escape");
    await expectFocusUsable(page);
  });

  test.describe("with touch", () => {
    test.use({ hasTouch: true });

    test("Rule 4 FocusNeverLost: a tap outside the open menu, on an inert link included, only closes it", async ({
      page,
    }) => {
      await page.goto("/");
      await waitForHydration(page);
      const downloads: string[] = [];
      page.on("download", (download) => downloads.push(download.url()));
      for (const [where, point] of Object.entries(outsideTargets(page))) {
        await openMenu(page);
        await expectOnlyCloses(page, where, async () => {
          const { x, y } = await point();
          await page.touchscreen.tap(x, y);
        });
      }
      await openMenu(page);
      await navLink(page, menuLinks[1] ?? "").tap();
      await expectClosed(page);
      await expect(sectionHeading(page, menuLinks[1] ?? "")).toBeFocused();
      expect(downloads).toEqual([]);
    });

    test("opening and closing the menu mid-page leaves the page where it was", async ({ page }) => {
      await page.goto("/");
      await waitForHydration(page);
      const scrolled = (): Promise<number> => page.evaluate(() => scrollY);
      await page.evaluate(() => scrollTo({ top: 3000, behavior: "instant" }));
      await frames(page, 2);
      const start = await scrolled();
      expect(start).toBeGreaterThan(2000);
      const { x, y } = await centre(menuButton(page))();
      const tapMenu = async (): Promise<void> => page.touchscreen.tap(x, y);
      const steps: Record<string, () => Promise<void>> = {
        "a tap on Menu closes it": tapMenu,
        Escape: async () => page.keyboard.press("Escape"),
        "a tap outside": async () => page.touchscreen.tap(phone.width / 2, phone.height - 40),
      };
      for (const [close, press] of Object.entries(steps)) {
        await tapMenu();
        await expect(navLink(page, menuLinks[0] ?? "")).toBeFocused();
        expect(await scrolled(), `after a tap on Menu opens it, before ${close}`).toBe(start);
        await press();
        await expectClosed(page);
        await expect(menuButton(page)).toBeFocused();
        expect(await scrolled(), `after ${close}`).toBe(start);
      }
    });

    test("Shift+Tab and Tab inside the open menu mid-page leave the page where it was", async ({ page }) => {
      await page.goto("/");
      await waitForHydration(page);
      const scrolled = (): Promise<number> => page.evaluate(() => scrollY);
      await page.evaluate(() => scrollTo({ top: 3000, behavior: "instant" }));
      await frames(page, 2);
      const start = await scrolled();
      expect(start).toBeGreaterThan(2000);
      const { x, y } = await centre(menuButton(page))();
      await page.touchscreen.tap(x, y);
      await expect(navLink(page, menuLinks[0] ?? "")).toBeFocused();
      const steps = [
        ["Shift+Tab", menuButton(page)],
        ["Shift+Tab", navLink(page, menuLinks.at(-1) ?? "")],
        ["Tab", menuButton(page)],
      ] as const;
      for (const [key, target] of steps) {
        await page.keyboard.press(key);
        await expect(target).toBeFocused();
        await frames(page, 2);
        expect(await scrolled(), `after ${key}`).toBe(start);
      }
    });
  });

  test("Rule 5 EscapeReturnsToButton: Escape closes the menu with focus on the button", async ({ page }) => {
    await page.goto("/");
    await waitForHydration(page);
    await openMenu(page);
    await page.keyboard.press("Tab");
    await page.keyboard.press("Escape");
    await expectClosed(page);
    await expect(menuButton(page)).toBeFocused();
    for (const label of menuLinks) await expect(navLink(page, label)).toBeHidden();
  });

  test("Rule 6 SectionFocusesHeading: each menu link closes the menu and focuses its section's heading", async ({
    page,
  }) => {
    await page.goto("/");
    await waitForHydration(page);
    for (const { id, label } of linked) {
      await openMenu(page);
      await navLink(page, label).click();
      await expect(page).toHaveURL(`/#${id}`);
      await expectClosed(page);
      const heading = sectionHeading(page, label);
      await expect(heading).toBeFocused();
      await expectBelowBar(heading);
      await expectFocusUsable(page);
    }
  });

  test("Rule 8 MenuKeepsLayout: opening and closing leave the bar's box unchanged", async ({ page }) => {
    await page.goto("/");
    await waitForHydration(page);
    const bar = page.getByRole("banner");
    const before = await bar.boundingBox();
    await openMenu(page);
    expect(await bar.boundingBox()).toEqual(before);
    await page.keyboard.press("Escape");
    await expectClosed(page);
    expect(await bar.boundingBox()).toEqual(before);
    await openMenu(page);
    expect(await bar.boundingBox()).toEqual(before);
    await menuButton(page).click();
    await expectClosed(page);
    expect(await bar.boundingBox()).toEqual(before);
  });

  test("Rule 1 OpenOnlyWhenNarrow: widening with the menu open closes it", async ({ page }) => {
    await page.goto("/");
    await waitForHydration(page);
    await openMenu(page);
    await page.keyboard.press("Shift+Tab");
    await expect(menuButton(page)).toBeFocused();
    await page.setViewportSize(desktop);
    await expectClosed(page);
    await expect(menuButton(page)).toBeHidden();
    for (const label of menuLinks) await expect(navLink(page, label)).toBeVisible();
    await expect(navLink(page, menuLinks[0] ?? "")).toBeFocused();
    await expectFocusUsable(page);
  });

  test("Rule 8 ListenerRunsOnce: each crossing fires one focusin", async ({ page }) => {
    await page.goto("/");
    await waitForHydration(page);
    await menuButton(page).focus();
    const focusins = await countFocusins(page);
    await page.setViewportSize(desktop);
    await expect(navLink(page, menuLinks[0] ?? "")).toBeFocused();
    expect(await focusins()).toBe(1);

    await page.setViewportSize(phone);
    await expect(menuButton(page)).toBeFocused();
    expect(await focusins()).toBe(2);
  });

  test("Rule 8 ListenerSettles: a resize across the breakpoint ends steady and usable", async ({ page }) => {
    await page.goto("/");
    await waitForHydration(page);
    await openMenu(page);
    await page.setViewportSize(desktop);
    await expectClosed(page);
    expect(new Set(await frames(page, 12)).size).toBe(1);
    await navLink(page, "Skills").click();
    await expect(sectionHeading(page, "Skills")).toBeFocused();

    await page.setViewportSize(phone);
    await expect(menuButton(page)).toBeVisible();
    expect(new Set(await frames(page, 12)).size).toBe(1);
    await openMenu(page);
    await page.keyboard.press("Escape");
    await expect(menuButton(page)).toBeFocused();
  });

  for (const fontSize of ["100%", "200%"]) {
    test(`Rule 9 FocusFollowsLayout: the four crossings move focus as the rule says, at ${fontSize} text`, async ({
      page,
    }) => {
      await page.goto("/");
      await waitForHydration(page);
      await page.evaluate((size) => {
        document.documentElement.style.fontSize = size;
      }, fontSize);
      const name = page.getByRole("banner").getByRole("link", { name: profile.name });

      await menuButton(page).focus();
      await page.setViewportSize(desktop);
      await expect(menuButton(page)).toBeHidden();
      await expect(navLink(page, menuLinks[0] ?? "")).toBeFocused();

      await navLink(page, "Background").focus();
      await page.setViewportSize(phone);
      await expect(navLink(page, "Background")).toBeHidden();
      await expect(menuButton(page)).toBeFocused();

      await name.focus();
      await page.setViewportSize(desktop);
      await expect(menuButton(page)).toBeHidden();
      await frames(page, 4);
      await expect(name).toBeFocused();

      await page.setViewportSize(phone);
      await expect(menuButton(page)).toBeVisible();
      await frames(page, 4);
      await expect(name).toBeFocused();
      await expectFocusUsable(page);
    });
  }

  test("when script downloads fail, the scrollable navigation row remains visible and usable instead of an inert Menu button", async ({
    page,
  }) => {
    await page.route("**/_next/static/**/*.js", (route) => route.abort());
    await page.goto("/");

    await expect(page.getByRole("banner")).not.toHaveAttribute("data-menu-ready", "");
    await expect(menuButton(page)).toBeHidden();
    const nav = page.getByRole("navigation", { name: "Sections" });
    await expect(nav).toBeVisible();
    await expect(nav).toHaveCSS("overflow-x", "auto");

    await navLink(page, "Skills").click();
    await expect(page).toHaveURL("/#skills");
    await expectBelowBar(sectionHeading(page, "Skills"));
  });
});

test.describe("at 1440x900", () => {
  test.use({ viewport: desktop });

  test("Tab and Shift+Tab between the bar's links mid-page leave the page where it was", async ({ page }) => {
    await page.goto("/");
    await waitForHydration(page);
    const scrolled = (): Promise<number> => page.evaluate(() => scrollY);
    await page.evaluate(() => scrollTo({ top: 3000, behavior: "instant" }));
    await frames(page, 2);
    const start = await scrolled();
    expect(start).toBeGreaterThan(2000);
    const first = navLink(page, menuLinks[0] ?? "");
    await first.evaluate((link: HTMLElement) => link.focus({ preventScroll: true }));
    const steps = [
      ["Tab", navLink(page, menuLinks[1] ?? "")],
      ["Shift+Tab", first],
      ["Shift+Tab", page.getByRole("banner").getByRole("link", { name: profile.name })],
    ] as const;
    for (const [key, target] of steps) {
      await page.keyboard.press(key);
      await expect(target).toBeFocused();
      await frames(page, 2);
      expect(await scrolled(), `after ${key}`).toBe(start);
    }
  });

  test("every bar link is at least 44px wide and section heading focus rings hug their text rather than spanning 720px", async ({
    page,
  }) => {
    await page.goto("/");
    await waitForHydration(page);

    const bar = page.getByRole("banner");
    const nameLinkBox = await bar.getByRole("link", { name: profile.name }).boundingBox();
    expect(nameLinkBox?.width, `${profile.name} link width >= 44`).toBeGreaterThanOrEqual(44);
    expect(nameLinkBox?.height, `${profile.name} link height >= 44`).toBeGreaterThanOrEqual(44);
    for (const label of menuLinks) {
      const box = await navLink(page, label).boundingBox();
      expect(box?.width, `${label} link width >= 44`).toBeGreaterThanOrEqual(44);
      expect(box?.height, `${label} link height >= 44`).toBeGreaterThanOrEqual(44);
    }

    for (const { label } of linked) {
      await navLink(page, label).click();
      const heading = sectionHeading(page, label);
      await expect(heading).toBeFocused();
      const widths = await heading.evaluate((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return {
          boxWidth: element.getBoundingClientRect().width,
          textWidth: range.getBoundingClientRect().width,
          openingWidth: element.parentElement?.getBoundingClientRect().width ?? 0,
        };
      });
      expect(widths.boxWidth, `${label} heading fits its text`).toBeLessThanOrEqual(widths.textWidth + 6);
      expect(widths.boxWidth, `${label} heading stays within opening column`).toBeLessThan(widths.openingWidth + 1);
    }
  });
});

test.describe("at 1440x900 with JavaScript off", () => {
  test.use({ viewport: desktop, javaScriptEnabled: false });

  test("the page reads top to bottom and End reaches its last content", async ({ page }) => {
    await page.goto("/");
    await expect(menuButton(page)).toBeHidden();
    await expect(page.locator("[data-skills-filters]")).toBeHidden();
    await expectReadingOrder(page);
  });

  test("each bar link jumps to its section with the heading below the bar", async ({ page }) => {
    await page.goto("/");
    for (const { id, label } of linked) {
      await navLink(page, label).click();
      await expect(page).toHaveURL(`/#${id}`);
      await expectBelowBar(sectionHeading(page, label));
    }
  });
});

for (const javaScriptEnabled of [true, false]) {
  test.describe(`at 320 px with JavaScript ${javaScriptEnabled ? "on" : "off"}`, () => {
    test.use({ viewport: narrowest, javaScriptEnabled });

    test("the page never scrolls sideways", async ({ page }) => {
      await page.goto("/");
      const root = page.locator("html");
      await expect(menuButton(page)).toBeVisible({ visible: javaScriptEnabled });
      expect(await root.evaluate((element) => element.scrollWidth)).toBe(await root.evaluate((el) => el.clientWidth));
      if (javaScriptEnabled) return;
      const row = page.getByRole("navigation", { name: "Sections" });
      await expect(row).toHaveCSS("overflow-x", "auto");
      expect(await row.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
      expect(await row.evaluate((element) => element.getBoundingClientRect().right)).toBeLessThanOrEqual(
        narrowest.width,
      );
    });

    test("at 200% text, the brand wraps at a word boundary, Menu stays intact, and nothing overflows sideways", async ({
      page,
    }) => {
      await page.goto("/");
      if (javaScriptEnabled) await waitForHydration(page);
      const root = page.locator("html");
      await root.evaluate(async (element) => {
        await document.fonts.ready;
        element.style.fontSize = "200%";
      });
      await expect(root).toHaveCSS("font-size", "32px");
      expect(await root.evaluate((el) => el.scrollWidth)).toBe(await root.evaluate((el) => el.clientWidth));

      const nameBox = await page
        .getByRole("banner")
        .getByRole("link", { name: profile.name })
        .evaluate((el) => {
          const rect = el.getBoundingClientRect();
          const textNode = el.firstChild;
          const text = textNode?.textContent ?? "";
          const wordRectCounts: number[] = [];
          if (textNode !== null) {
            let start = 0;
            for (const word of text.split(/\s+/u)) {
              const offset = text.indexOf(word, start);
              const range = document.createRange();
              range.setStart(textNode, offset);
              range.setEnd(textNode, offset + word.length);
              const rects = Array.from(range.getClientRects()).filter((r) => r.width > 0 && r.height > 0);
              wordRectCounts.push(rects.length);
              start = offset + word.length;
            }
          }
          const fullRange = document.createRange();
          fullRange.selectNodeContents(el);
          const lineRects = Array.from(fullRange.getClientRects()).filter((r) => r.width > 0 && r.height > 0);
          return { right: rect.right, width: rect.width, lineCount: lineRects.length, wordRectCounts };
        });
      expect(nameBox.width).toBeGreaterThanOrEqual(44);
      expect(nameBox.right).toBeLessThanOrEqual(narrowest.width);
      expect(nameBox.lineCount).toBeLessThanOrEqual(2);
      expect(nameBox.wordRectCounts).toEqual([1, 1]);

      if (javaScriptEnabled) {
        const button = menuButton(page);
        await expect(button).toBeVisible();
        const menuMetrics = await button.evaluate((el) => {
          const rect = el.getBoundingClientRect();
          const range = document.createRange();
          range.selectNodeContents(el);
          const lineRects = Array.from(range.getClientRects()).filter((r) => r.width > 0 && r.height > 0);
          return { width: rect.width, height: rect.height, right: rect.right, lineCount: lineRects.length };
        });
        expect(menuMetrics.width).toBeGreaterThanOrEqual(44);
        expect(menuMetrics.height).toBeGreaterThanOrEqual(44);
        expect(menuMetrics.right).toBeLessThanOrEqual(narrowest.width);
        expect(menuMetrics.lineCount).toBe(1);
      } else {
        const row = page.getByRole("navigation", { name: "Sections" });
        await expect(row).toBeVisible();
        expect(await row.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
        expect(await row.evaluate((el) => el.getBoundingClientRect().right)).toBeLessThanOrEqual(narrowest.width);
      }
    });
  });
}

const textContexts = [
  { viewport: phone, javaScriptEnabled: true },
  { viewport: desktop, javaScriptEnabled: true },
  { viewport: desktop, javaScriptEnabled: false },
];

for (const options of textContexts) {
  const { viewport, javaScriptEnabled } = options;
  const title = `200% text at ${viewport.width} px with JavaScript ${javaScriptEnabled ? "on" : "off"}`;
  test.describe(title, { tag: viewport === phone ? "@phone" : [] }, () => {
    test.use(options);

    test("the page fits without clipping, and only the bar and, without scripts, the project row scroll sideways", async ({
      page,
    }) => {
      await page.goto("/");
      const root = page.locator("html");
      await root.evaluate(async (element) => {
        await document.fonts.ready;
        element.style.fontSize = "200%";
      });
      await expect(root).toHaveCSS("font-size", "32px");
      await expect
        .poll(() =>
          page.evaluate(() => {
            const root = document.documentElement;
            const elements = Array.from(document.querySelectorAll(":is(header, main, header *, main *)"));
            const range = document.createRange();
            const projectRow = document.querySelector("[data-project-row]");
            const cards = projectRow?.querySelector("ul");
            if (!projectRow || !cards) return ["Missing project row"];
            const scripted = projectRow.hasAttribute("data-ready");
            const stories = scripted ? null : cards;
            if (!scripted && cards.scrollWidth <= cards.clientWidth) return ["Missing card scroller"];
            const hides = (overflow: string): boolean => overflow === "hidden" || overflow === "clip";
            const scroller = (element: Element): Element | null => {
              for (let parent = element.parentElement; parent !== null; parent = parent.parentElement) {
                if (/^(?:auto|scroll)$/.test(getComputedStyle(parent).overflowX)) return parent;
              }
              return null;
            };
            const row = document.querySelector("header nav");
            return elements.flatMap((element) => {
              if (
                scripted &&
                (element === cards ||
                  element.matches("[data-project-row] [aria-live]") ||
                  element.closest('[data-slide][inert], [data-row-controls] [aria-hidden="true"]') !== null)
              ) {
                return [];
              }
              const scrolledBy = scroller(element);
              if (scrolledBy !== null && scrolledBy !== stories) {
                return scrolledBy === row ? [] : [`${element.tagName} in a scroller`];
              }
              const story = element.closest("[data-slide]")?.getBoundingClientRect();
              if (stories !== null && scrolledBy === stories && (!story || story.width > stories.clientWidth)) {
                return ["Oversized card"];
              }
              const outside = (box: DOMRect): boolean =>
                box.width > 0 && (box.left < (story?.left ?? 0) || box.right > (story?.right ?? root.clientWidth));
              const { overflowX, overflowY, clipPath } = getComputedStyle(element);
              const clipped =
                ((hides(overflowX) || clipPath !== "none") && element.scrollWidth > element.clientWidth) ||
                ((hides(overflowY) || clipPath !== "none") && element.scrollHeight > element.clientHeight);
              const textOutside = Array.from(element.childNodes).some((node) => {
                if (node.nodeType !== Node.TEXT_NODE) return false;
                range.selectNodeContents(node);
                return Array.from(range.getClientRects()).some(outside);
              });
              const artwork = element instanceof SVGUseElement ? element.ownerSVGElement : null;
              const visibleFrame =
                artwork?.getAttribute("aria-hidden") === "true" && hides(getComputedStyle(artwork).overflowX)
                  ? artwork
                  : element;
              return clipped || textOutside || outside(visibleFrame.getBoundingClientRect()) ? [element.tagName] : [];
            });
          }),
        )
        .toEqual([]);
      expect(await root.evaluate((element) => element.scrollWidth)).toBe(await root.evaluate((el) => el.clientWidth));
      if (!javaScriptEnabled) await expectReadingOrder(page);
    });
  });
}
