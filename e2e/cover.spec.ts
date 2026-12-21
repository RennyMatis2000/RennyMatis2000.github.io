import { expect, test, type Page } from "@playwright/test";
import { projects, sections } from "../content";

const desktop = { width: 1440, height: 900 };
const bar = 60;

type Fade = { readonly id: number; readonly time: number };

type Frame = {
  time: number;
  y: number;
  cover: number;
  art: number;
  stage: number;
  wash: number;
  opacity: number;
  scene: string | undefined;
  fade: Fade | undefined;
  matrix: readonly number[];
  width: number;
  overflow: string;
};

async function ready(page: Page, path = "/") {
  await page.goto(path);
  await expect(page.locator("[data-project-row]")).toHaveAttribute("data-ready", "");
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  for (const image of ["[data-cover-art] img", "[data-projects-wash] img"])
    await page
      .locator(image)
      .evaluate((element: HTMLImageElement) => (element.getClientRects().length > 0 ? element.decode() : undefined));
}

async function paired(page: Page, path = "/") {
  await ready(page, path);
  await expect(page.locator("html")).toHaveAttribute("data-cover-paired", "");
  await page.mouse.move(400, 400);
}

async function record(page: Page) {
  return page.evaluateHandle(() => {
    const frames: Frame[] = [];
    let shift = 0;
    let running = true;
    const grid = document.querySelector("[data-intro-grid]");
    const picture = document.querySelector("[data-cover-art]");
    const image = picture?.querySelector("img");
    const stage = document.querySelector("[data-projects-stage]");
    const wash = document.querySelector("[data-projects-wash]");
    if (!grid || !picture || !image || !stage || !wash) throw new Error("Missing cover scene");
    if (PerformanceObserver.supportedEntryTypes.includes("layout-shift"))
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) shift += Number(Reflect.get(entry, "value") ?? 0);
      }).observe({ type: "layout-shift" });
    const fades: Animation[] = [];
    const fadeOf = (animation: CSSTransition): Fade => {
      if (!fades.includes(animation)) fades.push(animation);
      return { id: fades.indexOf(animation), time: Math.max(0, Number(animation.currentTime)) };
    };
    const sample = () => {
      if (!running) return;
      const m = new DOMMatrix(getComputedStyle(image).transform);
      const fade = picture
        .getAnimations()
        .find(
          (animation): animation is CSSTransition =>
            animation instanceof CSSTransition && animation.transitionProperty === "opacity",
        );
      frames.push({
        time: performance.now(),
        y: scrollY,
        cover: grid.getBoundingClientRect().top,
        art: picture.getBoundingClientRect().top,
        stage: stage.getBoundingClientRect().top,
        wash: wash.getBoundingClientRect().top,
        opacity: Number(getComputedStyle(picture).opacity),
        scene: document.documentElement.dataset.coverScene,
        fade: fade && fadeOf(fade),
        matrix: [m.a, m.b, m.c, m.d],
        width: document.documentElement.clientWidth,
        overflow: getComputedStyle(document.documentElement).overflowY,
      });
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
    return () => {
      running = false;
      return { frames, shift };
    };
  });
}

async function settled(page: Page, y: number) {
  await expect.poll(() => page.evaluate(() => Math.round(scrollY)), { timeout: 4000 }).toBe(y);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => Math.round(scrollY))).toBe(y);
}

/*
 * Gotcha(webkit): getComputedStyle reads a compositor-run opacity transition at the live clock, and falls back to the
 * last resolved style when that read has no value, so two frames' reads can step back while the screen does not. The
 * fade is checked through the transition's own current time, which follows the frame's clock.
 */
function expectContinuous(frames: readonly Frame[], end: number, direction: 1 | -1) {
  expect(frames.length).toBeGreaterThanOrEqual(3);
  const [first] = frames;
  if (!first) throw new Error("No frames");
  const destination = direction === 1 ? "projects" : "intro";
  expect(new Set(frames.flatMap(({ fade }) => (fade ? [fade.id] : []))).size).toBeLessThanOrEqual(1);
  for (const [index, frame] of frames.entries()) {
    if (!frame.fade) expect(frame.opacity).toBe(frame.scene === "projects" ? 0 : 1);
    expect(frame.width).toBe(first.width);
    expect(frame.overflow).toBe(first.overflow);
    expect(frame.matrix[1]).toBeCloseTo(0, 5);
    expect(frame.matrix[2]).toBeCloseTo(0, 5);
    expect(frame.matrix[0]).toBeCloseTo(frame.matrix[3] ?? 0, 5);
    expect(Math.abs(frame.cover - (bar - frame.y))).toBeLessThanOrEqual(1);
    expect(Math.abs(frame.stage - (bar + end - frame.y))).toBeLessThanOrEqual(1);
    if (frame.y <= end + 1) {
      expect(Math.abs(frame.wash - bar)).toBeLessThanOrEqual(1);
      expect(Math.abs(frame.art - bar)).toBeLessThanOrEqual(1);
    }
    const previous = frames[index - 1];
    if (!previous) continue;
    expect((frame.y - previous.y) * direction).toBeGreaterThanOrEqual(-1);
    if (frame.scene !== previous.scene) expect(frame.scene).toBe(destination);
    if (frame.fade && previous.fade) expect(frame.fade.time).toBeGreaterThanOrEqual(previous.fade.time);
    if (frame.time - previous.time <= 20) expect(Math.abs(frame.y - previous.y)).toBeLessThanOrEqual(end / 3);
  }
}

async function expectOpening(page: Page, flatDepth: boolean) {
  await expect
    .poll(() => page.locator("#projects").evaluate((section) => section.getBoundingClientRect().top))
    .toBe(bar);
  const viewport = page.viewportSize();
  if (!viewport) throw new Error("Missing viewport");
  const heading = page.getByRole("heading", { name: "Projects", level: 2 });
  const lead = page.getByText(sections[1].lead, { exact: true });
  const row = page.locator("[data-project-row]");
  await expect(row).toHaveCSS("opacity", "1");
  for (const visible of [
    heading,
    lead,
    row.getByRole("button", { name: "Previous" }),
    row.getByRole("button", { name: "Next" }),
    row.locator("[data-roll='0']"),
    page.locator("[data-projects-cue]"),
  ])
    await expect(visible).toBeInViewport({ ratio: 1 });
  await expect(row.locator("[data-roll='0']")).toContainText("01 / " + String(projects.length).padStart(2, "0"));
  const stage = await page.locator("[data-projects-stage]").evaluate((element) => ({
    ...element.getBoundingClientRect().toJSON(),
    page: document.documentElement.clientWidth,
  }));
  expect(stage.left).toBe(0);
  expect(stage.right).toBe(stage.page);
  expect(stage.top).toBe(bar);
  expect(Math.abs(stage.bottom - viewport.height)).toBeLessThanOrEqual(1);
  const slides = await row.evaluate((element) =>
    Array.from(element.querySelectorAll("[data-slide]"))
      .map((slide) => ({ ...slide.getBoundingClientRect().toJSON(), opacity: Number(getComputedStyle(slide).opacity) }))
      .filter((slide) => slide.opacity > 0)
      .sort((a, b) => a.left - b.left),
  );
  await expectBelowFold(page);
  expect(slides.map(({ opacity }) => opacity)).toEqual([0.18, 0.62, 1, 0.62, 0.18]);
  // Gotcha(webkit): Playwright's Windows WebKit draws the cards' 3D depth flat, so its outer cards sit wider.
  if (flatDepth) return;
  const [farLeft, left, middle, right, farRight] = slides;
  if (!farLeft || !left || !middle || !right || !farRight) throw new Error("Missing cards");
  expect(farLeft.left).toBeGreaterThanOrEqual(0);
  expect(farRight.right).toBeLessThanOrEqual(stage.page);
  for (const exposed of [
    left.left - farLeft.left,
    middle.left - left.left,
    right.right - middle.right,
    farRight.right - right.right,
  ])
    expect(exposed).toBeGreaterThanOrEqual(60);
  expect(middle.width).toBeGreaterThanOrEqual(400);
}

async function expectBelowFold(page: Page) {
  const viewport = page.viewportSize();
  if (!viewport) throw new Error("Missing viewport");
  const article = await page.getByRole("article").first().boundingBox();
  expect(article?.y).toBeGreaterThanOrEqual(viewport.height);
}

for (const viewport of [
  desktop,
  { width: 1280, height: 720 },
  { width: 1200, height: 704 },
  { width: 2560, height: 1300 },
]) {
  test.describe(`${viewport.width}x${viewport.height} opening`, () => {
    test.use({ viewport });

    test("a hash load shows the whole Projects opening edge to edge with five cards and the cue", async ({
      page,
      browserName,
    }) => {
      await paired(page, "/#projects");
      await expectOpening(page, browserName === "webkit");
      await expect(page.locator("#projects-heading")).toBeFocused();
      await expect(page.locator("html")).toHaveAttribute("data-cover-scene", "projects");
    });

    test("a small wheel step crosses to Projects and back with both layers pinned and every frame continuous", async ({
      page,
      browserName,
    }) => {
      await paired(page);
      const end = viewport.height - bar;
      const down = await record(page);
      await page.mouse.wheel(0, 16);
      await settled(page, end);
      const shrink = await down.evaluate((stop) => stop());
      expectContinuous(shrink.frames, end, 1);
      expect(shrink.shift).toBeLessThanOrEqual(0.001);
      expect(shrink.frames[0]?.opacity).toBe(1);
      expect(shrink.frames[0]?.matrix[0]).toBeCloseTo(1, 5);
      await expect(page.locator("html")).toHaveAttribute("data-cover-scene", "projects");
      await expect(page.locator("[data-cover-art]")).toHaveCSS("opacity", "0");
      await expectOpening(page, browserName === "webkit");

      const up = await record(page);
      await page.mouse.wheel(0, -16);
      await settled(page, 0);
      const grow = await up.evaluate((stop) => stop());
      expectContinuous(grow.frames, end, -1);
      expect(grow.shift).toBeLessThanOrEqual(0.001);
      await expect(page.locator("[data-cover-art]")).toHaveCSS("opacity", "1");
      await expect(page.locator("[data-cover-figures]")).toBeInViewport({ ratio: 1 });

      await page.mouse.wheel(0, 120);
      await settled(page, end);
      await page.mouse.wheel(0, 120);
      await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(end);
      await page.waitForTimeout(500);
      expect(await page.evaluate(() => scrollY)).toBeGreaterThan(end);
    });
  });
}

test.describe("wide cover interactions", () => {
  test.use({ viewport: desktop });

  test("a trackpad flick finishes on Projects and a reversal is left to the reader", async ({ page }) => {
    await paired(page);
    const flick = [8, 8, 6, 5, 4, 3, 2, 2, 1, 1];
    for (const delta of flick) await page.mouse.wheel(0, delta);
    const end = desktop.height - bar;
    const y = () => page.evaluate(() => Math.round(scrollY));
    await expect.poll(y, { timeout: 4000 }).toBeGreaterThanOrEqual(end);
    await page.waitForTimeout(500);
    const landed = await y();
    expect(landed).toBeLessThanOrEqual(end + flick.reduce((sum, delta) => sum + delta, 0));
    await page.waitForTimeout(300);
    expect(await y()).toBe(landed);
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await settled(page, 0);
    await page.mouse.wheel(0, 100);
    await page.mouse.wheel(0, -100);
    await settled(page, 0);
    await expect(page.locator("html")).toHaveAttribute("data-cover-scene", "intro");
  });

  test("Explore crosses with the selected project and keeps the anchor, focus and Back", async ({ page }) => {
    await paired(page);
    await page.locator("[data-cover-figures] a").nth(1).click();
    await expect(page.locator("#projects-heading")).toBeFocused();
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await settled(page, 0);
    await page.getByRole("link", { name: "Explore my work" }).click();
    await expect(page).toHaveURL("/#projects");
    await expect(page.locator("#projects-heading")).toBeFocused();
    await settled(page, desktop.height - bar);
    await expect(page.locator("html")).toHaveAttribute("data-cover-scene", "projects");
    await expect(page.locator("[data-slide]:not([inert])")).toHaveAttribute("data-slide", projects[1]?.slug ?? "");
    await expect(page.locator("[data-slide]:not([inert]) > a")).toBeInViewport({ ratio: 1 });
    const note = page.locator("[data-note-for='1']");
    if (projects[1]?.repo.visibility === "private") await expect(note).toBeInViewport({ ratio: 1 });
    else await expect(note).toHaveCount(0);
    await page.goBack();
    await expect(page).toHaveURL("/");
    await settled(page, 0);
    await expect(page.locator("html")).toHaveAttribute("data-cover-scene", "intro");
  });

  test("Page Down from the cover lands on the opening, while bar links and Back keep their own positions", async ({
    page,
  }) => {
    await paired(page);
    await page.keyboard.press("PageDown");
    await settled(page, desktop.height - bar);
    await page.evaluate(() => scrollTo({ top: 300, behavior: "instant" }));
    await settled(page, 300);
    await page.getByRole("banner").getByRole("link", { name: "Skills" }).click();
    await expect(page.locator("#skills h2")).toBeFocused();
    await page.goBack();
    await expect(page).toHaveURL("/");
    await settled(page, 300);
  });

  test("a project link lands on its chapter without being pulled back", async ({ page }) => {
    const slug = projects[0]?.slug ?? "";
    await paired(page, `/#${slug}`);
    const top = () => page.locator(`#${slug}`).evaluate((article) => Math.round(article.getBoundingClientRect().top));
    await expect.poll(top).toBeGreaterThanOrEqual(bar);
    const landed = await top();
    expect(landed).toBeLessThanOrEqual(bar + 1);
    await page.waitForTimeout(500);
    expect(await top()).toBe(landed);
  });
});

for (const { name, viewport } of [
  { name: "phone", viewport: { width: 390, height: 844 } },
  { name: "tablet", viewport: { width: 768, height: 1024 } },
  { name: "short window", viewport: { width: 1280, height: 680 } },
  { name: "reduced motion", viewport: desktop },
  { name: "forced colours", viewport: desktop },
  { name: "200% text", viewport: desktop },
]) {
  test(
    `${name} keeps native scrolling and the explanation`,
    { tag: name === "phone" ? "@phone" : [] },
    async ({ page }) => {
      await page.setViewportSize(viewport);
      if (name === "reduced motion") await page.emulateMedia({ reducedMotion: "reduce" });
      if (name === "forced colours") await page.emulateMedia({ forcedColors: "active" });
      if (name === "200% text")
        await page.addInitScript(() =>
          document.addEventListener("DOMContentLoaded", () =>
            document.documentElement.style.setProperty("font-size", "200%"),
          ),
        );
      await ready(page);
      await page.mouse.move(200, 400);
      await page.mouse.wheel(0, 32);
      await settled(page, 32);
      await expect(page.locator("html")).not.toHaveAttribute("data-cover-paired");
      await expect(page.getByText(sections[1].lead, { exact: true })).toHaveCount(1);
    },
  );
}

test("print leaves out the ink wash and the cue", async ({ page }) => {
  await page.setViewportSize(desktop);
  await ready(page);
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("[data-projects-stage]")).toBeHidden();
  await expect(page.locator("[data-projects-cue]")).toBeHidden();
  await expect(page.getByRole("article").first()).toBeVisible();
});
