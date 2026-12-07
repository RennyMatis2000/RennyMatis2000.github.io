import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";

const viewports = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];

test("the résumé HTML used for the PDF prints ink text on white paper", async ({ page }) => {
  const html = execFileSync(process.execPath, [".cache/resume/scripts/build-resume.js", "--html"], {
    encoding: "utf8",
  });
  await page.emulateMedia({ media: "print" });
  await page.setContent(html);
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  const paper = page.locator("body");
  await expect(paper).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(paper).toHaveCSS("color", "rgb(21, 23, 28)");
});

for (const viewport of viewports) {
  for (const javaScriptEnabled of [true, false]) {
    test.describe(`${viewport.width}x${viewport.height} with JavaScript ${javaScriptEnabled ? "on" : "off"}`, () => {
      test.use({ viewport, javaScriptEnabled, colorScheme: "light" });

      for (const route of ["/", "/about/", "/contact/", "/no-such-page/"]) {
        test(`${route} opens with the night background`, async ({ page }) => {
          const response = await page.goto(route);
          expect(response?.status()).toBe(route === "/no-such-page/" ? 404 : 200);
          await expect(page.locator("body")).toHaveCSS("background-color", "rgb(18, 22, 31)");
          await expect(page.getByRole("button", { name: /theme/i, includeHidden: true })).toHaveCount(0);
        });
      }
    });
  }
}
