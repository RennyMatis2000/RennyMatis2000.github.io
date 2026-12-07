import { expect, test } from "@playwright/test";
import { contactChannels, contactLinks, contactSignOff, profile } from "../content";

const viewports = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];

for (const viewport of viewports) {
  test.describe(`Contact at ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    test("offers every contact link with a target of at least 44 × 44 px", async ({ page, context }) => {
      await page.goto("/");
      const menuButton = page.getByRole("button", { name: "Menu" });
      if (await menuButton.isVisible()) await menuButton.click();
      await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Contact", exact: true }).click();
      await expect(page).toHaveURL("/contact/");

      const main = page.getByRole("main");
      await expect(main.getByRole("heading", { name: "Contact", level: 1 })).toBeVisible();
      await expect(main.locator("[data-page-owner]")).toHaveText(profile.name);
      await expect(main.getByText(contactSignOff, { exact: true })).toBeVisible();

      const { emailMe, github, linkedin, resume, email } = contactLinks;
      const panel = page.getByRole("banner");
      await expect(main.getByText(profile.email, { exact: true })).toBeVisible();
      await expect(main.getByRole("link")).toHaveCount(1 + contactChannels.length);
      for (const { href } of [github, linkedin]) {
        await context.route(href, (route) =>
          route.fulfill({ contentType: "text/html", body: "<title>Profile</title>" }),
        );
      }

      const tab = (external: boolean): string => (external ? " (opens in a new tab)" : "");
      for (const { landmark, destinations } of [
        {
          landmark: main,
          destinations: [
            { ...emailMe, label: emailMe.name },
            ...contactChannels.map((channel) => ({
              ...channel,
              label: `${channel.name}, ${channel.note}${tab(channel.external)}`,
            })),
          ],
        },
        {
          landmark: panel,
          destinations: [github, linkedin, resume, email].map((link) => ({
            ...link,
            label: `${link.name}${tab(link.external)}`,
          })),
        },
      ]) {
        for (const { name, href, external, label } of destinations) {
          const link = landmark.getByRole("link", { name: label, exact: true });
          await expect(link).toBeVisible();
          await expect(link).toHaveAttribute("href", href);
          const box = await link.boundingBox();
          expect(box?.width, `${name} target width`).toBeGreaterThanOrEqual(44);
          expect(box?.height, `${name} target height`).toBeGreaterThanOrEqual(44);
          if (external) {
            await expect(link).toHaveAttribute("target", "_blank");
            await expect(link).toHaveAttribute("rel", "noopener");
            const [tab] = await Promise.all([context.waitForEvent("page"), link.click()]);
            await expect(tab).toHaveURL(href);
            expect(await tab.evaluate(() => window.opener === null)).toBe(true);
            await tab.close();
          } else {
            await expect(link).not.toHaveAttribute("target");
            await expect(link).not.toHaveAttribute("rel");
          }
        }
      }

      const resumeLink = main.locator(`a[href="${resume.href}"]`);
      const pdf = await page.request.get(await resumeLink.evaluate((link: HTMLAnchorElement) => link.href));
      expect(pdf.status()).toBe(200);
      expect(pdf.headers()["content-type"]).toBe("application/pdf");
    });
  });
}
