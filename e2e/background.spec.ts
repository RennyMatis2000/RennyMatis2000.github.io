import { expect, test, type Locator } from "@playwright/test";
import { education, profile, roles, type YearMonth } from "../content";

const dateLabel = new Intl.DateTimeFormat("en-AU", { year: "numeric", month: "short", timeZone: "UTC" });

async function expectMonths(entry: Locator, months: readonly YearMonth[]) {
  const times = entry.locator("time");
  await expect(times).toHaveCount(months.length);
  for (const [index, month] of months.entries()) {
    await expect(times.nth(index)).toHaveAttribute("datetime", month);
    await expect(times.nth(index)).toHaveText(dateLabel.format(new Date(`${month}-01`)));
    await expect(times.nth(index)).toBeVisible();
  }
}

for (const javaScriptEnabled of [true, false]) {
  test.describe(`Background with JavaScript ${javaScriptEnabled ? "on" : "off"}`, () => {
    test.use({ viewport: { width: 1440, height: 900 }, javaScriptEnabled });

    test("shows both QUT and UQ degrees and the four roles newest first, each with its symbol, with no About intro or timeline", async ({
      page,
    }) => {
      await page.goto("/#background");
      const section = page.getByRole("region", { name: "Background", exact: true });
      const heading = section.getByRole("heading", { level: 2 });
      await expect(heading).toHaveText("My path into IT.");
      await expect(heading.locator("xpath=preceding-sibling::p")).toHaveText("Background");
      await expect(section.getByRole("heading", { level: 3 })).toHaveText(["Education", "Roles"]);

      const shownDegrees = education.filter((entry) => entry.showOnPage);
      const hiddenDegrees = education.filter((entry) => !entry.showOnPage);

      const degrees = section.getByRole("region", { name: "Education" });
      await expect(degrees.getByRole("heading", { level: 4 })).toHaveText(shownDegrees.map(({ degree }) => degree));

      for (const degree of shownDegrees) {
        const heading = page.getByRole("heading", { level: 4, name: degree.degree, exact: true });
        const entry = degrees.getByRole("listitem").filter({ has: heading });
        await expect(entry.getByText(degree.institution, { exact: true })).toBeVisible();
        await expect(entry.locator(":scope > span svg")).toBeVisible();
        if (degree.majors) await expect(entry.getByText(degree.majors.join(" and "), { exact: true })).toBeVisible();
        await expect(entry.getByText(`GPA ${degree.gpa.value}/${degree.gpa.scale}`)).toBeVisible();
        await expect(entry.getByRole("listitem")).toHaveText([...degree.honours]);
        await expectMonths(entry, [degree.start, degree.end ?? degree.expected]);
        if (degree.showGraduation) {
          const month = dateLabel.format(new Date(`${degree.end}-01`));
          await expect(entry).toContainText(`graduated ${month}`);
          await expect(entry).not.toContainText(/expected|present/i);
        }
      }

      for (const degree of hiddenDegrees) {
        await expect(section).not.toContainText(degree.institution);
        await expect(section).not.toContainText(degree.degree);
      }
      for (const paragraph of profile.intro) {
        await expect(section).not.toContainText(paragraph);
      }

      const rolesRegion = section.getByRole("region", { name: "Roles" });
      await expect(rolesRegion.getByRole("heading", { level: 4 })).toHaveText(roles.map(({ title }) => title));
      for (const role of roles) {
        const heading = page.getByRole("heading", { level: 4, name: role.title, exact: true });
        const entry = rolesRegion.getByRole("listitem").filter({ has: heading });
        await expect(entry.getByText(role.org, { exact: true })).toBeVisible();
        await expect(entry.locator(":scope > span svg")).toBeVisible();
        await expectMonths(entry, role.end === "present" ? [role.start] : [role.start, role.end]);
        if (role.end === "present") await expect(entry.getByText(/Present/)).toBeVisible();
      }
    });
  });
}

const layouts = [
  { width: 1440, height: 900, columns: 2, tag: [] },
  { width: 1280, height: 720, columns: 2, tag: [] },
  { width: 768, height: 1024, columns: 1, tag: [] },
  { width: 390, height: 844, columns: 1, tag: ["@phone"] },
] as const;

for (const { width, height, columns, tag } of layouts) {
  test.describe(`Background layout at ${width}x${height}`, { tag: [...tag] }, () => {
    test.use({ viewport: { width, height } });

    test(`lays Education and Roles out in ${columns === 2 ? "two columns" : "one stacked column"} with no overflow`, async ({
      page,
    }) => {
      await page.goto("/#background");
      const section = page.getByRole("region", { name: "Background", exact: true });
      const educationBox = await section.getByRole("region", { name: "Education" }).boundingBox();
      const rolesBox = await section.getByRole("region", { name: "Roles" }).boundingBox();
      if (educationBox === null || rolesBox === null) throw new Error("Missing Background column boxes");

      if (columns === 2) {
        expect(Math.abs(rolesBox.y - educationBox.y)).toBeLessThanOrEqual(1);
        expect(rolesBox.x).toBeGreaterThan(educationBox.x + educationBox.width);
        const share = educationBox.width / (educationBox.width + rolesBox.width);
        expect(share).toBeGreaterThan(0.35);
        expect(share).toBeLessThan(0.45);
        for (const role of roles) {
          const heading = page.getByRole("heading", { level: 4, name: role.title, exact: true });
          const entry = section.getByRole("region", { name: "Roles" }).getByRole("listitem").filter({ has: heading });
          const symbolBox = await entry.locator("svg").first().boundingBox();
          const placeBox = await entry.locator("p", { hasText: role.org }).first().boundingBox();
          const datesBox = await entry.locator("p", { has: page.locator("time") }).boundingBox();
          const titleBox = await heading.boundingBox();
          const summaryBox = await entry.getByText(role.summary, { exact: true }).boundingBox();
          if (
            symbolBox === null ||
            placeBox === null ||
            datesBox === null ||
            titleBox === null ||
            summaryBox === null
          ) {
            throw new Error(`Missing parts of ${role.title}`);
          }
          expect(symbolBox.x + symbolBox.width).toBeLessThan(titleBox.x);
          expect(titleBox.height, `${role.title} on one line`).toBeLessThan(30);
          expect(placeBox.y).toBeGreaterThanOrEqual(titleBox.y + titleBox.height - 1);
          expect(Math.abs(datesBox.y - placeBox.y), `${role.title} place and dates share a row`).toBeLessThanOrEqual(2);
          expect(datesBox.x).toBeGreaterThan(placeBox.x + placeBox.width);
          expect(summaryBox.y).toBeGreaterThanOrEqual(datesBox.y + datesBox.height - 1);
        }
      } else {
        expect(rolesBox.y).toBeGreaterThanOrEqual(educationBox.y + educationBox.height - 1);
      }

      const root = page.locator("html");
      expect(await root.evaluate((el) => el.scrollWidth)).toBe(await root.evaluate((el) => el.clientWidth));
    });
  });
}
