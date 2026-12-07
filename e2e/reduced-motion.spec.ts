import { expect, test, type Page } from "@playwright/test";
import { projects } from "../content";

const routes = [
  { path: "/", label: "Projects" },
  { path: "/about/", label: "About" },
  { path: "/contact/", label: "Contact" },
] as const;

const last = projects.length - 1;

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
  await expect(page.locator("html")).toHaveAttribute("data-layout", "staged");
  await expect(page.locator("[data-project-pip]").first()).toHaveAttribute("aria-current", "true");
}

const reducedMotion = "reduce";
const systemReduced = { reducedMotion } as const;
test.use({ viewport: { width: 1440, height: 900 }, ...systemReduced });

test("the system preference stills menu navigation and restoring motion brings the fade back", async ({ page }) => {
  await ready(page);
  const controls = page.getByRole("button", { name: /motion|scrolling/i, includeHidden: true });
  for (const route of [...routes.slice(1), routes[0]]) {
    const probe = await page.evaluateHandle(watchAnimations);
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: route.label }).click();
    await expect(page).toHaveURL(route.path);
    await expect(page.getByRole("heading", { name: route.label, level: 1 })).toBeFocused();
    const { animations, transitions } = await probe.evaluate(({ finish }) => finish());
    expect({ animations, transitions }).toEqual({ animations: [], transitions: [] });
    await probe.dispose();
    await expect(controls).toHaveCount(0);
  }

  const motion = "no-preference";
  await page.emulateMedia({ reducedMotion: motion });
  const probe = await page.evaluateHandle(watchAnimations);
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "About" }).click();
  await expect(page.getByRole("heading", { name: "About", level: 1 })).toBeFocused();
  expect((await probe.evaluate(({ finish }) => finish())).animations).toContain("page-fade");
  await probe.dispose();
  await page.goto("/no-such-page/");
  await expect(controls).toHaveCount(0);
});

test("every card shows at once, a pip jumps and the side panel moves without animation", async ({ page }) => {
  await ready(page);
  const cards = page.getByRole("article");
  for (const card of await cards.all()) {
    await expect(card).toHaveCSS("opacity", "1");
    await expect(card).toHaveCSS("transform", "none");
  }
  for (const shot of await page.locator("[data-project-shot]").all()) {
    expect(await shot.evaluate((element: HTMLElement) => element.style.transform)).toBe("");
  }

  let probe = await page.evaluateHandle(watchAnimations);
  await page.getByRole("navigation", { name: "Projects" }).getByRole("link", { name: projects[last]?.title }).click();
  await expect(page.locator("[data-project-pip]").nth(last)).toHaveAttribute("aria-current", "true");
  let watched = await probe.evaluate(({ finish }) => finish());
  expect(watched.positions, "scroll positions seen: the start and the end").toBeLessThanOrEqual(2);
  expect({ animations: watched.animations, transitions: watched.transitions }).toEqual({
    animations: [],
    transitions: [],
  });
  await probe.dispose();

  probe = await page.evaluateHandle(watchAnimations);
  await page.getByRole("button", { name: "Side panel" }).click();
  await expect(page.getByRole("banner")).toHaveAttribute("data-collapsed", "");
  watched = await probe.evaluate(({ finish }) => finish());
  expect({ animations: watched.animations, transitions: watched.transitions }).toEqual({
    animations: [],
    transitions: [],
  });
  await probe.dispose();
});

test("turning reduced motion on in an open tab stills the screenshots", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await ready(page);
  const shot = page.locator("[data-project-shot]").nth(last);
  await expect.poll(() => shot.evaluate((element: HTMLElement) => element.style.transform)).not.toBe("");

  const preference = await page.evaluateHandle(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    return {
      changed: new Promise<void>((resolve) => query.addEventListener("change", () => resolve(), { once: true })),
    };
  });
  await page.emulateMedia(systemReduced);
  await preference.evaluate(({ changed }) => changed);
  await preference.dispose();
  await expect.poll(() => shot.evaluate((element: HTMLElement) => element.style.transform)).toBe("");
});
