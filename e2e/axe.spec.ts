import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { projects } from "../content";
import { stubDemoVideo } from "./demo-video";

const routes = ["/", "/no-such-page/", ...projects.map(({ slug }) => `/projects/${slug}/`)];
const themes = ["light", "dark"] as const;
const viewports = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];

for (const viewport of viewports) {
  for (const colorScheme of themes) {
    test.describe(
      `${viewport.width}x${viewport.height} (${colorScheme})`,
      { tag: viewport.width === 390 ? "@phone" : [] },
      () => {
        test.use({ viewport, colorScheme });

        for (const route of routes) {
          test(`${route} has no axe violations`, async ({ page }) => {
            await stubDemoVideo(page);
            await page.goto(route);
            await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
            await page.locator("header[data-menu-ready]").waitFor({ state: "attached" });
            await page.evaluate(async () => {
              await document.fonts.ready;
              await new Promise((resolve) => requestAnimationFrame(resolve));
              const finite = document.getAnimations().filter((animation) => {
                if (animation.timeline !== document.timeline) return false;
                const end = animation.effect?.getComputedTiming().endTime;
                return typeof end === "number" && Number.isFinite(end);
              });
              await Promise.all(finite.map((animation) => animation.finished));
            });
            const { violations } = await new AxeBuilder({ page }).analyze();
            expect(violations).toEqual([]);
          });
        }
      },
    );
  }
}
