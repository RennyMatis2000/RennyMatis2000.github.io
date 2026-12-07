import { expect, test, type Locator, type Page } from "@playwright/test";
import { profile, resumeHref } from "../content";

const viewports = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];

async function expectInViewport(page: Page, locator: Locator): Promise<void> {
  await expect(locator).toBeVisible();
  const box = await locator.boundingBox();
  const viewport = page.viewportSize();
  expect(box).not.toBeNull();
  expect(viewport).not.toBeNull();
  if (box === null || viewport === null) return;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
}

async function expectMark(link: Locator, src: string): Promise<void> {
  const shown = link.locator("img");
  await expect(shown).toHaveCount(1);
  await expect(shown).toBeVisible();
  await expect(shown).toHaveAttribute("src", src);
  await expect.poll(() => shown.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
}

for (const viewport of viewports) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    test("the opener's lines and four links lie in the first screen", async ({ page }) => {
      await page.goto("/");
      expect(await page.evaluate(() => scrollY)).toBe(0);

      const panel = page.getByRole("banner");
      for (const line of [profile.name, profile.claim, "Brisbane, Queensland or remote. Available immediately."]) {
        await expectInViewport(page, panel.locator("#site-panel").getByText(line, { exact: true }));
      }

      const links = [
        { name: "GitHub (opens in a new tab)", href: profile.github },
        { name: "LinkedIn (opens in a new tab)", href: profile.linkedin },
        { name: "Résumé (PDF)", href: resumeHref },
        { name: "Email", href: `mailto:${profile.email}` },
      ];
      for (const { name, href } of links) {
        const link = panel.getByRole("link", { name, exact: true });
        await expect(link).toHaveAttribute("href", href);
        await expectInViewport(page, link);
        const box = await link.boundingBox();
        expect(box?.width).toBeGreaterThanOrEqual(44);
        expect(box?.height).toBeGreaterThanOrEqual(44);
      }

      const resume = panel.getByRole("link", { name: "Résumé (PDF)", exact: true });
      const pdf = await page.request.get(await resume.evaluate((link: HTMLAnchorElement) => link.href));
      expect(pdf.status()).toBe(200);
      expect(pdf.headers()["content-type"]).toBe("application/pdf");

      await expectMark(
        panel.getByRole("link", { name: "GitHub (opens in a new tab)", exact: true }),
        "/icons/github-white.svg",
      );
      await expectMark(
        panel.getByRole("link", { name: "LinkedIn (opens in a new tab)", exact: true }),
        "/icons/InBug-White.png",
      );
    });
  });
}
