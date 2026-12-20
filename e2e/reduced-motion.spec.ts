import { expect, test, type Page } from "@playwright/test";
import { profile, projects, sections } from "../content";

const [, ...laterSections] = sections;

function watchAnimations() {
  const listeners = new AbortController();
  const transitions: string[] = [];
  document.addEventListener("transitionrun", (event) => transitions.push(event.propertyName), {
    capture: true,
    signal: listeners.signal,
  });
  const animations = new Set<string>();
  const positions = new Set<number>();
  let frame = 0;
  const sample = (): void => {
    for (const animation of document.getAnimations()) animations.add(animation.id);
    positions.add(Math.round(scrollY));
    frame = requestAnimationFrame(sample);
  };
  sample();
  return {
    async finish() {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      cancelAnimationFrame(frame);
      listeners.abort();
      return { animations: [...animations], transitions, positions: positions.size };
    },
  };
}

async function ready(page: Page): Promise<void> {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.waitForFunction(() => {
    const link = document.querySelector("header nav a");
    const credentials = document.querySelector("[data-intro-credentials] a");
    const contact = document.getElementById("contact");
    const cards = document.querySelectorAll("[data-card]");
    const lastCard = cards.item(cards.length - 1);
    return (
      link !== null &&
      credentials !== null &&
      contact !== null &&
      lastCard !== null &&
      (contact.hasAttribute("data-reveal") || contact.hasAttribute("data-revealed")) &&
      Object.keys(link).some((key) => key.startsWith("__reactProps$")) &&
      Object.keys(credentials).some((key) => key.startsWith("__reactProps$")) &&
      Object.keys(contact).some((key) => key.startsWith("__reactProps$")) &&
      Object.keys(lastCard).some((key) => key.startsWith("__reactProps$"))
    );
  });
}

async function twoFrames(page: Page): Promise<void> {
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

async function expectAllSectionsAndCardsAtRest(page: Page): Promise<void> {
  for (const { id } of sections) {
    const section = page.locator(`#${id}`);
    await expect(section).toHaveCSS("opacity", "1");
    await expect(section).toHaveCSS("transform", "none");
    const inner = section.locator("> div").first();
    await expect(inner).toHaveCSS("opacity", "1");
    await expect(inner).toHaveCSS("transform", "none");
  }
  await expect(page.locator("[data-project-row]")).toHaveCSS("opacity", "1");
  await expect(page.locator("[data-project-row]")).toHaveCSS("transform", "none");
  await expect(page.locator("[data-pinned]")).toHaveCount(0);
  for (const card of await page.getByRole("article").all()) {
    await expect(card).toHaveCSS("opacity", "1");
    await expect(card).toHaveCSS("transform", "none");
    await expect(card.locator("figure")).toHaveCSS("position", "static");
    await expect(card.locator("figure")).toHaveCSS("transform", "none");
    await expect(card.locator("figure img")).toHaveCSS("position", "static");
    await expect(card.locator("figure img")).toHaveCSS("opacity", "1");
    for (const heading of await card.locator("h3, [data-step], figcaption").all()) {
      await expect(heading).toHaveCSS("opacity", "1");
      await expect(heading).toHaveCSS("transform", "none");
    }
  }
}

test.describe("desktop with reduced motion", () => {
  const reducedMotion = "reduce";
  test.use({ viewport: { width: 1440, height: 900 }, reducedMotion });

  test("scrolling, every bar, credentials and cover strip link, and the row's buttons leave animations empty, fire no transitionrun, and jump in one frame", async ({
    page,
  }) => {
    await ready(page);
    await expectAllSectionsAndCardsAtRest(page);

    const scrollProbe = await page.evaluateHandle(watchAnimations);
    const maxScroll = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    for (let y = 0; y <= maxScroll; y += 450) {
      await page.evaluate((top) => scrollTo({ top, behavior: "instant" }), y);
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(undefined))));
    }
    await page.evaluate((top) => scrollTo({ top, behavior: "instant" }), maxScroll);
    await twoFrames(page);
    const scrollWatched = await scrollProbe.evaluate(({ finish }) => finish());
    expect({ animations: scrollWatched.animations, transitions: scrollWatched.transitions }).toEqual({
      animations: [],
      transitions: [],
    });
    await expect(page.locator('[data-card] [aria-current="step"]')).toHaveCount(0);
    await scrollProbe.dispose();

    const nav = page.getByRole("navigation", { name: "Sections" });
    for (const { id, label } of laterSections) {
      await twoFrames(page);
      const probe = await page.evaluateHandle(watchAnimations);
      await nav.getByRole("link", { name: label, exact: true }).click();
      await expect(page).toHaveURL(`/#${id}`);
      const watched = await probe.evaluate(({ finish }) => finish());
      expect(watched.positions, `bar link #${id} jumps in next frame`).toBeLessThanOrEqual(2);
      expect({ animations: watched.animations, transitions: watched.transitions }, `bar link #${id}`).toEqual({
        animations: [],
        transitions: [],
      });
      await probe.dispose();
    }

    await twoFrames(page);
    const nameProbe = await page.evaluateHandle(watchAnimations);
    await page.getByRole("banner").getByRole("link", { name: profile.name, exact: true }).click();
    await expect(page).toHaveURL("/#intro");
    const nameWatched = await nameProbe.evaluate(({ finish }) => finish());
    expect(nameWatched.positions, "bar name link jumps in next frame").toBeLessThanOrEqual(2);
    expect({ animations: nameWatched.animations, transitions: nameWatched.transitions }).toEqual({
      animations: [],
      transitions: [],
    });
    await nameProbe.dispose();

    for (const href of ["#background", "#skills"]) {
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      await twoFrames(page);
      const probe = await page.evaluateHandle(watchAnimations);
      await page.locator(`[data-intro-credentials] a[href="${href}"]`).click();
      await expect(page).toHaveURL(`/${href}`);
      const watched = await probe.evaluate(({ finish }) => finish());
      expect(watched.positions, `credentials link ${href} jumps in next frame`).toBeLessThanOrEqual(2);
      expect({ animations: watched.animations, transitions: watched.transitions }, `credentials link ${href}`).toEqual({
        animations: [],
        transitions: [],
      });
      await probe.dispose();
    }

    const status = page.locator("[data-project-row] [aria-live]");
    for (const [index, { slug, title }] of projects.entries()) {
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      const link = page.locator(`[data-cover-figures] a[data-show-project="${slug}"]`);
      await twoFrames(page);
      const probe = await page.evaluateHandle(watchAnimations);
      await link.click();
      await expect(page).toHaveURL("/#projects");
      await expect(status).toHaveText(`${title}, project ${index + 1} of ${projects.length}`);
      const watched = await probe.evaluate(({ finish }) => finish());
      expect(watched.positions, `strip link for ${slug} jumps in next frame`).toBeLessThanOrEqual(2);
      expect({ animations: watched.animations, transitions: watched.transitions }, `strip link for ${slug}`).toEqual({
        animations: [],
        transitions: [],
      });
      await probe.dispose();
    }

    const current = page.locator("[data-project-row] [data-slide]:not([inert])");
    for (const name of ["Next", "Previous"]) {
      const before = await current.getAttribute("data-slide");
      await twoFrames(page);
      const probe = await page.evaluateHandle(watchAnimations);
      await page.getByRole("button", { name, exact: true }).click();
      await expect(current).not.toHaveAttribute("data-slide", before ?? "");
      await expect(current).toHaveCSS("transform", "matrix(1, 0, 0, 1, 0, 0)");
      const watched = await probe.evaluate(({ finish }) => finish());
      expect(watched.positions, `${name} leaves the page in place`).toBe(1);
      expect({ animations: watched.animations, transitions: watched.transitions }, name).toEqual({
        animations: [],
        transitions: [],
      });
      await probe.dispose();
    }

    const skills = page.getByRole("region", { name: "Skills", exact: true });
    const filters = skills.locator("[data-skills-filters]");
    await filters.getByRole("combobox").scrollIntoViewIfNeeded();
    await twoFrames(page);
    const filterProbe = await page.evaluateHandle(watchAnimations);
    await filters.getByRole("combobox").selectOption("second-earth");
    await filters.getByRole("button", { name: "Data and databases" }).click();
    await filters.getByRole("button", { name: "Show all", exact: true }).click();
    const filterWatched = await filterProbe.evaluate(({ finish }) => finish());
    expect({ animations: filterWatched.animations, transitions: filterWatched.transitions }).toEqual({
      animations: [],
      transitions: [],
    });
    await filterProbe.dispose();

    const detailLink = page.locator("#capstone").getByRole("link", {
      name: "Read project details for Student Risk and Advisor Briefing",
    });
    const repoLink = page.locator("#capstone").getByRole("link", {
      name: "View repository on GitHub for Student Risk and Advisor Briefing (opens in a new tab)",
    });
    await detailLink.scrollIntoViewIfNeeded();
    await twoFrames(page);
    const hoverProbe = await page.evaluateHandle(watchAnimations);
    await detailLink.hover();
    await expect(detailLink.locator("span").last()).toHaveCSS("transform", "none");
    await repoLink.hover();
    await expect(repoLink.locator("span").last()).toHaveCSS("transform", "none");
    const hoverWatched = await hoverProbe.evaluate(({ finish }) => finish());
    expect({ animations: hoverWatched.animations, transitions: hoverWatched.transitions }).toEqual({
      animations: [],
      transitions: [],
    });
    await hoverProbe.dispose();
  });
});

test.describe("phone menu with reduced motion", { tag: "@phone" }, () => {
  const reducedMotion = "reduce";
  test.use({ viewport: { width: 390, height: 844 }, reducedMotion });

  test("scrolling and every phone menu link leave animations empty, fire no transitionrun, and jump in one frame", async ({
    page,
  }) => {
    await ready(page);
    await expectAllSectionsAndCardsAtRest(page);

    const scrollProbe = await page.evaluateHandle(watchAnimations);
    const maxScroll = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    for (let y = 0; y <= maxScroll; y += 600) {
      await page.evaluate((top) => scrollTo({ top, behavior: "instant" }), y);
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(undefined))));
    }
    await page.evaluate((top) => scrollTo({ top, behavior: "instant" }), 0);
    await twoFrames(page);
    const scrollWatched = await scrollProbe.evaluate(({ finish }) => finish());
    expect({ animations: scrollWatched.animations, transitions: scrollWatched.transitions }).toEqual({
      animations: [],
      transitions: [],
    });
    await scrollProbe.dispose();

    const menuButton = page.getByRole("banner").getByRole("button", { name: "Menu" });
    const nav = page.getByRole("navigation", { name: "Sections" });
    for (const { id, label } of laterSections) {
      await menuButton.click();
      await expect(menuButton).toHaveAttribute("aria-expanded", "true");
      await twoFrames(page);
      const probe = await page.evaluateHandle(watchAnimations);
      await nav.getByRole("link", { name: label, exact: true }).click();
      await expect(page).toHaveURL(`/#${id}`);
      const watched = await probe.evaluate(({ finish }) => finish());
      expect(watched.positions, `menu link #${id} jumps in next frame`).toBeLessThanOrEqual(2);
      expect({ animations: watched.animations, transitions: watched.transitions }, `menu link #${id}`).toEqual({
        animations: [],
        transitions: [],
      });
      await probe.dispose();
    }
  });
});

test.describe("mid-visit reduced motion change", () => {
  test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });

  test("page.emulateMedia applies without a reload, revealing waiting sections and silencing motion at once", async ({
    page,
  }) => {
    await ready(page);

    await expect(page.locator("[data-pinned]").first()).toBeAttached();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await twoFrames(page);

    await expectAllSectionsAndCardsAtRest(page);

    const scrollProbe = await page.evaluateHandle(watchAnimations);
    const maxScroll = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    for (let y = 0; y <= maxScroll; y += 600) {
      await page.evaluate((top) => scrollTo({ top, behavior: "instant" }), y);
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(undefined))));
    }
    const scrollWatched = await scrollProbe.evaluate(({ finish }) => finish());
    expect({ animations: scrollWatched.animations, transitions: scrollWatched.transitions }).toEqual({
      animations: [],
      transitions: [],
    });
    await scrollProbe.dispose();

    const jumpProbe = await page.evaluateHandle(watchAnimations);
    await page
      .getByRole("navigation", { name: "Sections" })
      .getByRole("link", { name: "Background", exact: true })
      .click();
    await expect(page).toHaveURL("/#background");
    const jumpWatched = await jumpProbe.evaluate(({ finish }) => finish());
    expect(jumpWatched.positions, "mid-visit reduce jumps in next frame").toBeLessThanOrEqual(2);
    expect({ animations: jumpWatched.animations, transitions: jumpWatched.transitions }).toEqual({
      animations: [],
      transitions: [],
    });
    await jumpProbe.dispose();
  });
});
