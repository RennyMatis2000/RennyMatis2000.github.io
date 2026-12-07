import { expect, test, type Page } from "@playwright/test";
import { profile } from "../content";

type Route = { readonly path: string; readonly label: string };

const routes: readonly Route[] = [
  { path: "/", label: "Projects" },
  { path: "/about/", label: "About" },
  { path: "/contact/", label: "Contact" },
];

const moves = routes.flatMap((from) => routes.filter((to) => to !== from).map((to) => ({ from, to })));

type Sample = {
  readonly time: number;
  readonly heading: string;
  readonly opacity: number;
  readonly animations: number;
};

function sampleUntilSettled(target: { readonly path: string; readonly label: string }): Promise<Sample[]> {
  const samples: Sample[] = [];
  return new Promise((resolve) => {
    const sample = (time: number): void => {
      const main = document.querySelector("main");
      const heading = document.querySelector("h1");
      const opacity = main === null ? Number.NaN : Number(getComputedStyle(main).opacity);
      const animations = document.getAnimations().length;
      samples.push({ time, heading: heading?.textContent ?? "", opacity, animations });
      const settled =
        location.pathname === target.path &&
        heading?.textContent === target.label &&
        document.activeElement === heading &&
        animations === 0 &&
        opacity === 1;
      if (settled) resolve(samples);
      else requestAnimationFrame(sample);
    };
    sample(performance.now());
  });
}

async function waitForHydration(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const link = document.querySelector("nav a");
    return link !== null && Object.keys(link).some((key) => key.startsWith("__reactProps$"));
  });
}

async function expectOn(page: Page, route: Route): Promise<void> {
  await expect(page).toHaveURL(route.path);
  await expect(page).toHaveTitle(`${route.label} | ${profile.name}`);
  const menu = page.getByRole("navigation", { name: "Main" });
  for (const other of routes) {
    const link = menu.getByRole("link", { name: other.label, exact: true });
    if (other === route) await expect(link).toHaveAttribute("aria-current", "page");
    else await expect(link).not.toHaveAttribute("aria-current");
  }
}

async function move(page: Page, from: Route, to: Route): Promise<Sample[]> {
  await page.goto(from.path);
  await waitForHydration(page);
  await expectOn(page, from);
  await page.evaluate(() => Object.assign(window, { shellStayedMounted: true }));
  const samples = page.evaluate(sampleUntilSettled, { path: to.path, label: to.label });
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: to.label, exact: true }).click();
  const settled = await samples;
  await expectOn(page, to);
  await expect(page.getByRole("heading", { level: 1, name: to.label })).toBeFocused();
  expect(await page.evaluate(() => "shellStayedMounted" in window)).toBe(true);
  return settled;
}

test.use({ viewport: { width: 1440, height: 900 } });

test.describe("with motion", () => {
  const reducedMotion = "no-preference";
  test.use({ reducedMotion });

  for (const { from, to } of moves) {
    test(`the menu moves from ${from.path} to ${to.path} with a fade`, async ({ page }) => {
      const samples = await move(page, from, to);
      const leaving = samples.filter((sample) => sample.heading === from.label);
      const arriving = samples.filter((sample) => sample.heading === to.label);
      expect(leaving.some((sample) => sample.opacity < 1)).toBe(true);
      const first = arriving[0];
      const shown = arriving.find((sample) => sample.opacity === 1);
      expect(first?.opacity).toBeLessThan(0.5);
      const fadeIn = (shown?.time ?? Number.NaN) - (first?.time ?? Number.NaN);
      expect(fadeIn).toBeGreaterThanOrEqual(150);
      expect(fadeIn).toBeLessThanOrEqual(400);
    });
  }

  for (const { from, to } of moves) {
    test(`Back and Forward move between ${from.path} and ${to.path}`, async ({ page }) => {
      await move(page, from, to);
      await page.goBack();
      await expectOn(page, from);
      await expect(page.getByRole("heading", { level: 1, name: from.label })).toBeFocused();
      await page.goForward();
      await expectOn(page, to);
      await expect(page.getByRole("heading", { level: 1, name: to.label })).toBeFocused();
    });
  }
});

test.describe("with reduced motion", () => {
  const reducedMotion = "reduce";
  test.use({ reducedMotion });

  for (const { from, to } of moves) {
    test(`the menu moves from ${from.path} to ${to.path} with no animation`, async ({ page }) => {
      const samples = await move(page, from, to);
      expect(samples.filter((sample) => sample.animations > 0 || sample.opacity !== 1)).toEqual([]);
    });
  }
});

for (const route of routes.filter(({ path }) => path !== "/")) {
  test(`${route.path} scrolls natively under the wheel`, async ({ page }) => {
    await page.goto(route.path);
    await page.evaluate(() => {
      const block = document.createElement("div");
      block.style.height = "300vh";
      document.body.append(block);
    });
    expect(await page.evaluate(() => document.documentElement.scrollHeight > innerHeight)).toBe(true);
    await page.mouse.move(1000, 450);
    await page.mouse.wheel(0, 100);
    await page.waitForFunction(() => scrollY > 0);
  });
}
