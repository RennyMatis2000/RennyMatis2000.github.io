import { expect, test, type Locator } from "@playwright/test";
import { contactButtons, contactClosing, contactLinks, profile, profileAvailability, sections } from "../content";

const viewports = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];

const directContactButtons = contactButtons.filter(({ kind }) => kind === "email" || kind === "linkedin");

async function expectUniformButtonRow(
  container: Locator,
  buttons: readonly (typeof contactButtons)[number][],
  expectedEmailHref: string,
): Promise<void> {
  const links = container.getByRole("link");
  await expect(links).toHaveCount(buttons.length);
  await expect(links).toHaveText(buttons.map(({ label }) => label));

  const styles = await links.evaluateAll((elements) =>
    elements.map((element) => {
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      const icon = element.querySelector("svg, img")?.getBoundingClientRect();
      return {
        height: rect.height,
        borderRadius: style.borderRadius,
        fontSize: style.fontSize,
        fontWeight: style.fontWeight,
        iconHeight: icon?.height ?? 0,
      };
    }),
  );

  const first = styles[0];
  if (first === undefined) throw new Error("Missing contact buttons");
  for (const entry of styles) {
    expect(Math.abs(entry.height - first.height)).toBeLessThanOrEqual(1);
    expect(entry.borderRadius).toBe(first.borderRadius);
    expect(entry.fontSize).toBe(first.fontSize);
    expect(entry.fontWeight).toBe(first.fontWeight);
    expect(Math.abs(entry.iconHeight - first.iconHeight)).toBeLessThanOrEqual(1);
  }

  for (const { kind, label, accessibleName, href, external } of buttons) {
    const link = container.getByRole("link", { name: accessibleName, exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveText(label);
    await expect(link).toHaveAttribute("href", kind === "email" ? expectedEmailHref : href);
    const box = await link.boundingBox();
    expect(box?.width, `${label} target width`).toBeGreaterThanOrEqual(44);
    expect(box?.height, `${label} target height`).toBeGreaterThanOrEqual(44);
    if (external) {
      await expect(link).toHaveAttribute("target", "_blank");
      await expect(link).toHaveAttribute("rel", "noopener");
    } else {
      await expect(link).not.toHaveAttribute("target");
      await expect(link).not.toHaveAttribute("rel");
    }
  }
}

for (const viewport of viewports) {
  const tag = viewport.width === 390 ? "@phone" : [];
  test.describe(`Contact at ${viewport.width}x${viewport.height}`, { tag }, () => {
    test.use({ viewport });

    test("renders closing copy with Email + LinkedIn in Contact, and all four destinations in Intro and Footer", async ({
      page,
      context,
    }) => {
      await page.goto("/");
      if (viewport.width === 390) {
        const menu = page.getByRole("banner").getByRole("button", { name: "Menu" });
        await page.waitForFunction(() => {
          const button = document.querySelector("header button");
          return button !== null && Object.keys(button).some((key) => key.startsWith("__reactProps$"));
        });
        await menu.click();
        await expect(menu).toHaveAttribute("aria-expanded", "true");
      }
      await page
        .getByRole("navigation", { name: "Sections" })
        .getByRole("link", { name: "Contact", exact: true })
        .click();
      await expect(page).toHaveURL("/#contact");

      const section = page.getByRole("region", { name: "Contact", exact: true });
      await expect(section.getByRole("heading", { level: 2 })).toBeInViewport();
      await expect(section.getByText(sections[4].lead, { exact: true })).toBeVisible();
      await expect(section.getByText(profileAvailability, { exact: true })).toBeVisible();
      await expect(section.getByText(profile.email, { exact: true })).toBeVisible();

      const addressLink = section.getByRole("link", { name: profile.email, exact: true });
      await expect(addressLink).toBeVisible();
      await expect(addressLink).toHaveText(profile.email);
      await expect(addressLink).toHaveAttribute("href", contactClosing.emailHref);
      await expect(addressLink).not.toHaveAttribute("target");
      const addressBox = await addressLink.boundingBox();
      expect(addressBox?.height, "address link target height").toBeGreaterThanOrEqual(44);
      await expect(section.getByRole("link", { name: "Email", exact: true })).toHaveCount(1);
      await expect(section.locator("[data-contact-buttons]").getByRole("link", { name: profile.email })).toHaveCount(0);

      for (const { href } of [contactLinks.github, contactLinks.linkedin]) {
        await context.route(href, (route) =>
          route.fulfill({ contentType: "text/html", body: "<title>Profile</title>" }),
        );
      }

      const intro = page.getByRole("region", { name: "Intro", exact: true }).locator("[data-intro-links]");
      const footer = page.getByRole("contentinfo");
      const footerNav = footer.getByRole("navigation", { name: "Footer" });
      await expect(footerNav.getByRole("link")).toHaveCount(sections.length - 1);
      await expect(footerNav.getByRole("link", { name: /resume/i })).toHaveCount(0);
      await expectUniformButtonRow(footer.locator("[data-footer-links]"), contactButtons, contactLinks.email.href);
      await expect(section.getByRole("link")).toHaveCount(directContactButtons.length + 1);
      await expectUniformButtonRow(
        section.locator("[data-contact-buttons]"),
        directContactButtons,
        contactClosing.emailHref,
      );

      if (viewport.width === 390) {
        const introBoxes = await intro.getByRole("link").evaluateAll((els) =>
          els.map((el) => {
            const r = el.getBoundingClientRect();
            return { y: r.y, width: r.width, height: r.height };
          }),
        );
        const [b0, b1, b2, b3] = introBoxes;
        expect(introBoxes).toHaveLength(4);
        if (b0 !== undefined && b1 !== undefined && b2 !== undefined && b3 !== undefined) {
          expect(Math.abs(b0.y - b1.y)).toBeLessThanOrEqual(1);
          expect(Math.abs(b2.y - b3.y)).toBeLessThanOrEqual(1);
          expect(b2.y).toBeGreaterThan(b0.y + b0.height - 1);
          for (const box of introBoxes) expect(Math.abs(box.width - b0.width)).toBeLessThanOrEqual(1);
        }

        const contactBoxes = await section
          .locator("[data-contact-buttons]")
          .getByRole("link")
          .evaluateAll((els) =>
            els.map((el) => {
              const r = el.getBoundingClientRect();
              return { y: r.y, width: r.width };
            }),
          );
        const [c0, c1] = contactBoxes;
        expect(contactBoxes).toHaveLength(2);
        if (c0 !== undefined && c1 !== undefined) {
          expect(Math.abs(c0.y - c1.y)).toBeLessThanOrEqual(1);
          expect(Math.abs(c0.width - c1.width)).toBeLessThanOrEqual(1);
        }
      }

      const linkedinLink = section.getByRole("link", { name: contactLinks.linkedin.accessibleName, exact: true });
      const [linkedinPage] = await Promise.all([context.waitForEvent("page"), linkedinLink.click()]);
      await expect(linkedinPage).toHaveURL(contactLinks.linkedin.href);
      expect(await linkedinPage.evaluate(() => window.opener === null)).toBe(true);
      await linkedinPage.close();

      await page.getByRole("banner").locator('a[href="#intro"]').click();
      await expect(page).toHaveURL("/#intro");
      await expect
        .poll(() => intro.evaluate((links) => getComputedStyle(links.closest("[data-intro-text]") ?? links).transform))
        .toMatch(/^(?:none|matrix\(1, 0, 0, 1, 0, 0\))$/);
      await expectUniformButtonRow(intro, contactButtons, contactLinks.email.href);
      const githubLink = intro.getByRole("link", { name: contactLinks.github.accessibleName, exact: true });
      const [githubPage] = await Promise.all([context.waitForEvent("page"), githubLink.click()]);
      await expect(githubPage).toHaveURL(contactLinks.github.href);
      expect(await githubPage.evaluate(() => window.opener === null)).toBe(true);
      await githubPage.close();

      const resumeLink = intro.getByRole("link", { name: contactLinks.resume.accessibleName, exact: true });
      const pdf = await page.request.get(await resumeLink.evaluate((link: HTMLAnchorElement) => link.href));
      expect(pdf.status()).toBe(200);
      expect(pdf.headers()["content-type"]).toBe("application/pdf");
    });
  });
}

test.describe("Copy beside the contact address", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("puts the address on the clipboard and says Copied", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/#contact");
    const section = page.getByRole("region", { name: "Contact", exact: true });
    const copy = section.getByRole("button", { name: "Copy email address" });
    await expect(copy).toHaveText("Copy");
    expect((await copy.boundingBox())?.height, "Copy target height").toBeGreaterThanOrEqual(44);
    await copy.click();
    await expect(copy).toHaveText("Copied");
    await expect(section.getByRole("status")).toHaveText("Email address copied");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(profile.email);
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test("keeps the address link and shows no Copy button", async ({ page }) => {
      await page.goto("/#contact");
      const section = page.getByRole("region", { name: "Contact", exact: true });
      await expect(section.getByRole("link", { name: profile.email, exact: true })).toBeVisible();
      await expect(section.getByRole("button")).toHaveCount(0);
    });
  });
});
