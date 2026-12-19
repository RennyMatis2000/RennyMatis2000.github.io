import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { contactButtons, profile, projects } from "../content";

async function boxOf(
  locator: Locator,
  label: string,
): Promise<{ readonly x: number; readonly y: number; readonly width: number; readonly height: number }> {
  const box = await locator.boundingBox();
  if (box === null) throw new Error(`Missing box for ${label}`);
  return box;
}

async function waitForSettledPage(page: Page): Promise<void> {
  await page.locator("header[data-menu-ready]").waitFor({ state: "attached" });
  await page.evaluate(async () => {
    await document.fonts.ready;
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    for (;;) {
      await frame();
      await frame();
      const running = document.getAnimations().filter((animation) => {
        if (animation.timeline !== document.timeline || animation.playState !== "running") return false;
        const end = animation.effect?.getComputedTiming().endTime;
        return typeof end === "number" && Number.isFinite(end);
      });
      if (running.length === 0) return;
      await Promise.all(running.map((animation) => animation.finished));
    }
  });
}

async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);
}

test.describe("320x568 narrow screen at 100% and 200% text", () => {
  test.use({ viewport: { width: 320, height: 568 } });

  for (const scale of [1, 2]) {
    test(`keeps zero horizontal overflow and intact top bar at ${scale * 100}% root font size`, async ({ page }) => {
      await page.goto("/");
      await expect(page.locator("header[data-menu-ready]")).toBeVisible();
      if (scale === 2) {
        await page.evaluate(() => {
          document.documentElement.style.fontSize = "200%";
        });
      }
      await waitForSettledPage(page);
      await expectNoHorizontalOverflow(page);

      const banner = page.getByRole("banner");
      const brand = banner.getByRole("link", { name: profile.name, exact: true });
      const menu = banner.getByRole("button", { name: "Menu" });
      await expect(brand).toBeVisible();
      await expect(menu).toBeVisible();

      const brandBox = await boxOf(brand, "brand");
      const menuBox = await boxOf(menu, "menu");
      expect(brandBox.x).toBeGreaterThanOrEqual(0);
      expect(menuBox.x + menuBox.width).toBeLessThanOrEqual(320);
      expect(brandBox.x + brandBox.width).toBeLessThanOrEqual(menuBox.x + 1);
    });
  }
});

test.describe("390x844 phone layout", { tag: "@phone" }, () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("renders the cover band under the bar, 2x2 contact buttons, a flat project row with the next card peeking, stacked chapters and stacked Background", async ({
    page,
  }) => {
    await page.goto("/");
    await waitForSettledPage(page);
    await expectNoHorizontalOverflow(page);

    const intro = page.getByRole("region", { name: "Intro" });
    const introButtons = intro.locator("[data-intro-links]").getByRole("link");
    await expect(introButtons).toHaveCount(contactButtons.length);

    const buttonBoxes = [];
    for (let i = 0; i < contactButtons.length; i += 1) {
      const box = await boxOf(introButtons.nth(i), `intro button ${i}`);
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
      buttonBoxes.push(box);
    }
    const [b0, b1, b2, b3] = buttonBoxes;
    if (b0 === undefined || b1 === undefined || b2 === undefined || b3 === undefined) {
      throw new Error("Expected four intro contact buttons");
    }
    expect(Math.abs(b0.y - b1.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(b2.y - b3.y)).toBeLessThanOrEqual(1);
    expect(b2.y).toBeGreaterThan(b0.y + b0.height);
    expect(Math.abs(b0.width - b1.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(b0.width - b2.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(b0.width - b3.width)).toBeLessThanOrEqual(1);

    const bar = await boxOf(page.getByRole("banner"), "bar");
    const band = await boxOf(intro.locator("[data-cover-art] img"), "cover band");
    expect(band.x).toBe(0);
    expect(band.width).toBe(390);
    expect(Math.abs(band.height - (390 * 240) / 375)).toBeLessThanOrEqual(1);
    expect(Math.abs(band.y - (bar.y + bar.height))).toBeLessThanOrEqual(1);
    expect(band.y + band.height).toBeLessThan(b0.y);
    await expect(intro.locator("[data-cover-figures]")).toBeHidden();

    const row = page.locator("[data-project-row]");
    const [current, next] = await row.locator("[data-slide] > a").all();
    if (current === undefined || next === undefined) throw new Error("Expected at least two project cards");
    await current.scrollIntoViewIfNeeded();
    const currentBox = await boxOf(current, "current project card");
    const nextBox = await boxOf(next, "next project card");
    const track = await boxOf(row.locator("ul").first(), "card track");
    const gutter = track.x;
    expect(gutter).toBeGreaterThanOrEqual(16);
    expect(Math.abs(track.x + track.width - (390 - gutter))).toBeLessThanOrEqual(1);
    expect(Math.abs(currentBox.x - track.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(currentBox.width - track.width)).toBeLessThanOrEqual(1);
    expect(nextBox.x).toBeGreaterThanOrEqual(track.x + track.width);
    const status = await boxOf(row.locator("[data-row-controls] > [aria-hidden]"), "count and name");
    expect(Math.abs(status.x - gutter)).toBeLessThanOrEqual(1);
    expect(status.y).toBeGreaterThan(currentBox.y + currentBox.height);
    const [previousButton, nextButton] = await row.getByRole("button").all();
    if (previousButton === undefined || nextButton === undefined) throw new Error("Expected Previous and Next");
    const previousBox = await boxOf(previousButton, "Previous");
    const nextButtonBox = await boxOf(nextButton, "Next");
    expect(previousBox.height).toBeGreaterThanOrEqual(52);
    expect(Math.abs(previousBox.width - nextButtonBox.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(previousBox.y - nextButtonBox.y)).toBeLessThanOrEqual(1);
    expect(previousBox.y).toBeGreaterThan(status.y + status.height - 1);

    const firstCard = page.locator("[data-card]").first();
    const firstFigureImg = firstCard.locator("figure img");
    await expect(firstFigureImg).toHaveCSS("position", "static");
    const firstCap = firstCard.locator("figcaption");
    await expect(firstCap).toBeVisible();
    const imgBox = await boxOf(firstFigureImg, "phone figure image");
    const capBox = await boxOf(firstCap, "phone figcaption");
    const summary = await boxOf(firstCard.locator("h3 + p"), "summary");
    const details = await boxOf(firstCard.getByRole("link").first(), "project details");
    expect(imgBox.y).toBeGreaterThan(summary.y + summary.height);
    expect(capBox.y).toBeGreaterThanOrEqual(imgBox.y + imgBox.height - 1);
    expect(details.y).toBeGreaterThan(capBox.y + capBox.height);

    const background = page.getByRole("region", { name: "Background", exact: true });
    const educationBox = await boxOf(background.getByRole("region", { name: "Education" }), "Education");
    const rolesBox = await boxOf(background.getByRole("region", { name: "Roles" }), "Roles");
    expect(rolesBox.y).toBeGreaterThan(educationBox.y + educationBox.height);
  });
});

test.describe("768x1024 tablet layout", () => {
  test.use({ viewport: { width: 768, height: 1024 } });

  test("renders the cover band, tablet 2-column Intro header, full-width actions, 2-column credentials and stacked Background", async ({
    page,
  }) => {
    await page.goto("/");
    await waitForSettledPage(page);
    await expectNoHorizontalOverflow(page);

    const intro = page.getByRole("region", { name: "Intro" });
    const nameBox = await boxOf(intro.getByRole("heading", { level: 1 }), "name");
    const claimBox = await boxOf(intro.locator("[data-intro-claim]"), "claim");
    const availabilityBox = await boxOf(intro.locator("[data-intro-availability]"), "availability");
    const actionsBox = await boxOf(intro.locator("[data-intro-links]"), "actions");
    const credentials = intro.locator("[data-intro-credentials] > li");
    const bandBox = await boxOf(intro.locator("[data-cover-art] img"), "cover band");

    expect(claimBox.x).toBeGreaterThan(nameBox.x + nameBox.width);
    expect(availabilityBox.x).toBeGreaterThan(nameBox.x + nameBox.width);
    expect(availabilityBox.y).toBeGreaterThan(claimBox.y);
    expect(actionsBox.y).toBeGreaterThan(
      Math.max(nameBox.y + nameBox.height, availabilityBox.y + availabilityBox.height) - 2,
    );

    await expect(credentials).toHaveCount(2);
    const credLeft = await boxOf(credentials.nth(0), "degree credential");
    const credRight = await boxOf(credentials.nth(1), "stack credential");
    expect(Math.abs(credLeft.y - credRight.y)).toBeLessThanOrEqual(2);
    expect(credRight.x).toBeGreaterThan(credLeft.x + credLeft.width - 2);

    expect(bandBox.x).toBe(0);
    expect(bandBox.width).toBe(768);
    expect(bandBox.y + bandBox.height).toBeLessThan(nameBox.y);
    await expect(intro.locator("[data-cover-figures]")).toBeHidden();

    const firstCard = page.locator("[data-card]").first();
    const summary = await boxOf(firstCard.locator("h3 + p"), "summary");
    const figure = await boxOf(firstCard.locator("figure"), "tablet figure");
    const details = await boxOf(firstCard.getByRole("link").first(), "project details");
    expect(figure.y).toBeGreaterThan(summary.y + summary.height);
    expect(details.y).toBeGreaterThan(figure.y + figure.height);

    const background = page.getByRole("region", { name: "Background", exact: true });
    const educationBox = await boxOf(background.getByRole("region", { name: "Education" }), "Education");
    const rolesBox = await boxOf(background.getByRole("region", { name: "Roles" }), "Roles");
    expect(rolesBox.y).toBeGreaterThan(educationBox.y + educationBox.height);
  });
});

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
]) {
  test.describe(`${viewport.width}x${viewport.height} desktop layout`, () => {
    test.use({ viewport });

    test("renders the cover strip, the turned project row, project summaries and actions beside uncropped images, focused single-project Skills width and horizontal Background", async ({
      page,
    }) => {
      await page.goto("/");
      await waitForSettledPage(page);
      await expectNoHorizontalOverflow(page);

      const strip = page.locator("#intro [data-cover-figures] > li");
      await expect(strip).toHaveCount(projects.length);
      const stripBoxes = [];
      for (let i = 0; i < projects.length; i += 1) stripBoxes.push(await boxOf(strip.nth(i), `strip item ${i}`));
      for (const [i, box] of stripBoxes.entries()) {
        expect(Math.abs(box.y - (stripBoxes[0]?.y ?? 0)), `strip item ${i} shares the first row`).toBeLessThanOrEqual(
          1,
        );
        expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
        if (i > 0)
          expect(box.x).toBeGreaterThanOrEqual((stripBoxes[i - 1]?.x ?? 0) + (stripBoxes[i - 1]?.width ?? 0) - 1);
      }

      const row = page.locator("[data-project-row]");
      await expect(row).toHaveAttribute("data-ready", "");
      await row.scrollIntoViewIfNeeded();
      const middle = viewport.width / 2;
      const current = await boxOf(row.locator("[data-slide]:not([inert]) > a"), "current card");
      expect(Math.abs(current.x + current.width / 2 - middle)).toBeLessThanOrEqual(1);
      expect(Math.abs(current.width - (viewport.width >= 1440 ? 440 : 400))).toBeLessThanOrEqual(1);
      const right = await boxOf(row.locator("[data-slide]").nth(1).locator("> a"), "right card");
      expect(right.height).toBeLessThan(current.height);
      expect(right.x).toBeGreaterThan(current.x);
      expect(right.x + right.width).toBeGreaterThan(current.x + current.width + 60);
      const pitch = await row.evaluate((element) => Number.parseFloat(element.style.getPropertyValue("--row-pitch")));
      expect(pitch).toBeCloseTo(Math.min(424, viewport.width * 0.225), 0);
      const [previousButton, nextButton] = await row.getByRole("button").all();
      if (previousButton === undefined || nextButton === undefined) throw new Error("Expected Previous and Next");
      for (const [button, side] of [
        [previousButton, -1],
        [nextButton, 1],
      ] as const) {
        const box = await boxOf(button, "row button");
        expect(box.width).toBeGreaterThanOrEqual(172);
        expect(box.height).toBeGreaterThanOrEqual(52);
        expect(Math.abs(box.x + box.width / 2 - (middle + side * pitch))).toBeLessThanOrEqual(2);
      }

      const figures = page.locator("[data-card] figure img");
      await expect(figures).toHaveCount(projects.length);
      const firstFigure = figures.first();
      await expect(firstFigure).toHaveCSS("position", "static");
      const figureBox = await boxOf(firstFigure, "first static figure");
      const firstCard = page.locator("[data-card]").first();
      const summary = await boxOf(firstCard.locator("h3 + p"), "project summary");
      const actions = firstCard.getByRole("link");
      await expect(actions).toHaveCount(2);
      expect(figureBox.width).toBeGreaterThan(summary.width);
      expect(figureBox.x).toBeGreaterThan(summary.x + summary.width);
      for (const action of await actions.all()) {
        const button = await boxOf(action, "project action");
        expect(button.height).toBeGreaterThanOrEqual(52);
        expect(button.x + button.width).toBeLessThan(figureBox.x);
      }

      const skills = page.getByRole("region", { name: "Tools by project" });
      const filters = skills.locator("[data-skills-filters]");
      const leadTitle = projects[0].title;
      await filters.getByRole("combobox").selectOption({ label: leadTitle });
      await expect(skills.getByRole("link", { name: leadTitle, exact: true })).toBeVisible();
      const grid = skills.locator("ol").first();
      await expect(grid).toHaveAttribute("data-focused", "one");
      const focusedGridBox = await boxOf(grid, "focused skills grid");
      const focusedColBox = await boxOf(grid.locator(":scope > li").first(), "focused skills column");
      expect(focusedGridBox.width).toBeGreaterThanOrEqual(600);
      expect(Math.abs(focusedColBox.width - focusedGridBox.width)).toBeLessThanOrEqual(1);

      const background = page.getByRole("region", { name: "Background", exact: true });
      const educationBox = await boxOf(background.getByRole("region", { name: "Education" }), "Education");
      const rolesBox = await boxOf(background.getByRole("region", { name: "Roles" }), "Roles");
      expect(Math.abs(educationBox.y - rolesBox.y)).toBeLessThanOrEqual(2);
      expect(rolesBox.x).toBeGreaterThan(educationBox.x + educationBox.width);
    });

    for (const colorScheme of ["light", "dark"] as const) {
      test(`passes axe with zero violations in ${colorScheme} theme`, async ({ page }) => {
        await page.emulateMedia({ colorScheme });
        await page.goto("/");
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await waitForSettledPage(page);
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations).toEqual([]);
      });
    }
  });
}
