import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";

const navy = "rgb(15, 27, 45)";
const white = "rgb(255, 255, 255)";
const night = "rgb(18, 22, 31)";

const viewports = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];

test("the resume HTML used for the PDF prints ink text on white paper", async ({ page }) => {
  const html = execFileSync(process.execPath, [".cache/resume/scripts/build-resume.js", "--html"], {
    encoding: "utf8",
  });
  await page.emulateMedia({ media: "print" });
  await page.setContent(html);
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  const paper = page.locator("body");
  await expect(paper).toHaveCSS("background-color", white);
  await expect(paper).toHaveCSS("color", "rgb(21, 23, 28)");
});

for (const viewport of viewports) {
  for (const javaScriptEnabled of [true, false]) {
    for (const colorScheme of ["light", "dark"] as const) {
      const title = `${viewport.width}x${viewport.height} ${colorScheme} with JavaScript ${javaScriptEnabled ? "on" : "off"}`;
      test.describe(title, { tag: viewport.width === 390 ? "@phone" : [] }, () => {
        test.use({ viewport, javaScriptEnabled, colorScheme });

        for (const route of ["/", "/no-such-page/"]) {
          test(`${route} follows ${colorScheme} system theme with a navy bar and footer`, async ({ page }) => {
            const response = await page.goto(route);
            expect(response?.status()).toBe(route === "/no-such-page/" ? 404 : 200);
            await expect(page.locator("body")).toHaveCSS("background-color", colorScheme === "dark" ? night : white);
            await expect(page.getByRole("banner")).toHaveCSS("background-color", navy);
            await expect(page.getByRole("contentinfo")).toHaveCSS("background-color", navy);
            if (!javaScriptEnabled) {
              await expect(page.getByRole("button", { name: /theme|dark|light/i })).toHaveCount(0);
            }
          });
        }
      });
    }
  }
}
