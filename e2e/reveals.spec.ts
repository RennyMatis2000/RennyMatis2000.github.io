import { expect, test, type Page } from "@playwright/test";
import { projects, sections } from "../content";

async function waitForHydration(page: Page) {
  await expect(page.locator("[data-project-row]")).toHaveAttribute("data-ready", "");
}

const nativeScrollConfigs: readonly {
  readonly name: string;
  readonly viewport: { readonly width: number; readonly height: number };
  readonly hasTouch: boolean;
  readonly tag: string[];
}[] = [
  { name: "desktop", viewport: { width: 1440, height: 900 }, hasTouch: false, tag: [] },
  { name: "phone", viewport: { width: 390, height: 844 }, hasTouch: true, tag: ["@phone"] },
];

for (const config of nativeScrollConfigs) {
  test.describe(`native scrolling on ${config.name}`, { tag: config.tag }, () => {
    test.use({ viewport: config.viewport, hasTouch: config.hasTouch });

    test("Event.prototype.preventDefault is never called during wheel, touch and key scrolling", async ({ page }) => {
      await page.addInitScript(() => {
        const prevented: string[] = [];
        const original = Event.prototype.preventDefault;
        Event.prototype.preventDefault = function preventDefaultSpy(this: Event) {
          prevented.push(this.type);
          return original.call(this);
        };
        Object.defineProperty(window, "__prevented", { value: prevented, configurable: true });
      });

      await page.goto("/");
      await waitForHydration(page);

      await page.mouse.move(config.viewport.width / 2, config.viewport.height / 2);
      await page.mouse.wheel(0, 480);
      await page.mouse.wheel(0, 480);
      await page.mouse.wheel(0, -320);

      for (const key of ["PageDown", "ArrowDown", "ArrowDown", "End", "PageUp", "ArrowUp", "Home"]) {
        await page.keyboard.press(key);
      }

      await page.evaluate(() => {
        const target = document.getElementById("main") ?? document.body;
        for (const type of ["touchstart", "touchmove", "touchend"]) {
          target.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }));
        }
      });

      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(undefined))));

      const prevented = await page.evaluate(() => {
        const list = Reflect.get(window, "__prevented");
        return Array.isArray(list) ? list.map(String) : [];
      });
      expect(prevented.filter((type) => ["wheel", "touchmove", "touchstart", "keydown"].includes(type))).toEqual([]);
    });
  });
}

test("statement wipes once and layout stays put as the reader returns", async ({ page }) => {
  await page.goto("/");
  await waitForHydration(page);
  await page.evaluate(async () => {
    await document.fonts.ready;
    document.addEventListener("animationstart", (event) => {
      if (event.target instanceof HTMLHeadingElement && event.pseudoElement === "::after") {
        const el = event.target;
        el.dataset.enters = String(Number(el.dataset.enters ?? 0) + 1);
      }
    });
  });
  for (const section of sections.slice(1)) {
    const heading = page.locator("#" + section.id + " h2");
    await heading.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await expect(heading).toHaveAttribute("data-enters", "1");
    await expect(heading.locator("span")).toHaveCSS("opacity", "1");
    const y = await heading.evaluate((el) => el.getBoundingClientRect().top + scrollY);
    await page.evaluate(() => scrollTo(0, 0));
    await heading.scrollIntoViewIfNeeded();
    await expect(heading).toHaveAttribute("data-enters", "1");
    expect(await heading.evaluate((el) => el.getBoundingClientRect().top + scrollY)).toBeCloseTo(y, 0);
  }
});

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 375, height: 812 },
]) {
  test.describe("Contact shortcuts at " + viewport.width, { tag: viewport.width === 375 ? "@phone" : [] }, () => {
    test.use({ viewport });
    test("shortcuts yield to the cover, focused actions and the closing screen", async ({ page }) => {
      await page.goto("/");
      await waitForHydration(page);
      const dock = page.locator("[data-dock]");
      await expect(dock).toBeHidden();
      const showShortcuts = () =>
        page
          .locator("#skills")
          .getByText("Skills", { exact: true })
          .evaluate((label) => {
            scrollTo({ top: label.getBoundingClientRect().top + scrollY - innerHeight, behavior: "instant" });
          });
      await showShortcuts();
      await expect(dock).toBeVisible();
      await expect(dock.locator("a")).toHaveText(["Email", "Resume"]);
      await page.locator("#skills [aria-labelledby=skills-by-project]").evaluate((el) => {
        const top = el.getBoundingClientRect().top + scrollY;
        scrollTo({ top: top - innerHeight + 80, behavior: "instant" });
      });
      await expect(dock).toBeHidden();
      await showShortcuts();
      await expect(dock).toBeVisible();
      const action = page.locator("[data-card] a").first();
      await page.keyboard.press("Tab");
      await action.focus();
      await expect(action).toBeInViewport({ ratio: 1 });
      await expect(dock).toBeHidden();
      await page.locator("#contact").evaluate((el) => el.scrollIntoView());
      await expect(dock).not.toHaveAttribute("data-visible", "");
      await page.keyboard.press("End");
      await expect(dock).toBeHidden();
    });
    test("blocked scripts leave every stage and Background entry in normal flow", async ({ page }) => {
      await page.route("**/*.js*", (route) => route.abort());
      await page.goto("/");
      await expect(page.locator("[data-pinned]")).toHaveCount(0);
      await expect(page.locator("[data-dock]")).toBeHidden();
      const steps = page.locator("[data-step]");
      await expect(steps).toHaveCount(projects.flatMap((p) => p.stages).length);
      for (const item of await page.locator("h2, [data-step], #background li").all()) {
        await expect(item).toHaveCSS("opacity", "1");
        await expect(item).toHaveCSS("transform", "none");
      }
    });
  });
}
