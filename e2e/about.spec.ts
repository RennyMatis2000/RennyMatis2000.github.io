import { expect, test, type Locator } from "@playwright/test";
import { education, profile, roles, skillGroups, type YearMonth } from "../content";

const dateLabel = new Intl.DateTimeFormat("en-AU", { year: "numeric", month: "long", timeZone: "UTC" });

async function expectMonths(entry: Locator, months: readonly YearMonth[]) {
  const times = entry.locator("time");
  await expect(times).toHaveCount(months.length);
  for (const [index, month] of months.entries()) {
    await expect(times.nth(index)).toHaveAttribute("datetime", month);
    await expect(times.nth(index)).toHaveText(dateLabel.format(new Date(`${month}-01`)));
    await expect(times.nth(index)).toBeVisible();
  }
}

function entryWithHeading(section: Locator, name: string) {
  return section.getByRole("listitem").filter({
    has: section.page().getByRole("heading", { level: 3, name, exact: true }),
  });
}

for (const javaScriptEnabled of [true, false]) {
  test.describe(`with JavaScript ${javaScriptEnabled ? "on" : "off"}`, () => {
    test.use({ javaScriptEnabled });

    test("About shows the introduction, experience, skills and education from content", async ({ page }) => {
      await page.goto("/about/");
      const main = page.getByRole("main");
      await expect(main.getByRole("heading", { level: 1, name: "About" })).toBeVisible();
      await expect(main.locator("[data-page-owner]")).toHaveText(profile.name);
      await expect(main.getByRole("heading", { level: 2 })).toHaveText([
        "Introduction",
        "Selected experience",
        "Skills",
        "Education",
      ]);

      const intro = main.getByRole("region", { name: "Introduction" });
      await expect(intro.getByRole("paragraph")).toHaveText([...profile.intro]);

      const experience = main.getByRole("region", { name: "Selected experience" });
      await expect(experience.getByRole("heading", { level: 3 })).toHaveText(roles.map((role) => role.title));
      for (const role of roles) {
        const entry = entryWithHeading(experience, role.title);
        await expect(entry.getByText(role.org, { exact: true })).toBeVisible();
        if (role.unit) await expect(entry.getByText(role.unit, { exact: true })).toBeVisible();
        await expect(entry.getByText(role.summary, { exact: true })).toBeVisible();
        await expectMonths(entry, role.end === "present" ? [role.start] : [role.start, role.end]);
        if (role.end === "present") await expect(entry.getByText(/Present/)).toBeVisible();
      }

      const skills = main.getByRole("region", { name: "Skills" });
      await expect(skills.getByRole("heading", { level: 3 })).toHaveText(skillGroups.map((group) => group.name));
      for (const group of skillGroups) {
        const items = entryWithHeading(skills, group.name).getByRole("listitem");
        await expect(items).toHaveText([...group.items]);
      }

      const degrees = main.getByRole("region", { name: "Education" });
      await expect(degrees.getByRole("heading", { level: 3 })).toHaveText(education.map((degree) => degree.degree));
      for (const degree of education) {
        const entry = entryWithHeading(degrees, degree.degree);
        await expect(entry.getByText(degree.institution, { exact: true })).toBeVisible();
        if (degree.majors) await expect(entry.getByText(degree.majors.join(" and "), { exact: true })).toBeVisible();
        await expect(
          entry.getByText(`GPA ${degree.gpa.value.toFixed(3)} out of ${degree.gpa.scale.toFixed(3)}`),
        ).toBeVisible();
        await expect(entry.getByRole("listitem")).toHaveText([...degree.honours]);
        await expectMonths(entry, [degree.start, degree.end ?? degree.expected]);
        if (degree.showGraduation) {
          const month = dateLabel.format(new Date(`${degree.end}-01`));
          await expect(entry.getByText(`Graduated ${month}`, { exact: true })).toBeVisible();
          await expect(entry).not.toContainText(/expected|present/i);
        }
        if (degree.expected) await expect(entry.getByText("Expected graduation")).toBeVisible();
      }
    });
  });
}
