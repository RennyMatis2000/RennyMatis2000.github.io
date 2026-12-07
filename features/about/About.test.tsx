import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { education, profile, roles, skillGroups } from "../../content";
import { About } from "./About";
import { Education } from "./Education";
import { SkillGroups } from "./SkillGroups";
import { Timeline } from "./Timeline";

afterEach(cleanup);

test("About renders the intro and section headings in reading order", () => {
  render(<About />);
  expect(screen.getByRole("heading", { level: 1, name: "About" }).getAttribute("tabindex")).toBe("-1");
  expect(screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)).toEqual([
    "Introduction",
    "Selected experience",
    "Skills",
    "Education",
  ]);
  const intro = within(screen.getByRole("region", { name: "Introduction" }));
  expect(intro.getAllByRole("paragraph").map((paragraph) => paragraph.textContent)).toEqual(profile.intro);
});

test("Timeline renders every role and its date range", () => {
  render(<Timeline />);
  const entries = screen.getAllByRole("listitem");
  expect(entries).toHaveLength(roles.length);
  for (const [index, role] of roles.entries()) {
    const entry = entries[index];
    if (!entry) throw new Error(`Missing role: ${role.title}`);
    expect(within(entry).getByRole("heading").textContent).toBe(role.title);
    expect(within(entry).getByText(role.summary)).toBeTruthy();
    expect([...entry.querySelectorAll("time")].map((date) => date.dateTime)).toEqual(
      role.end === "present" ? [role.start] : [role.start, role.end],
    );
    if (role.end === "present") expect(within(entry).getByText(/Present/)).toBeTruthy();
  }
});

test("SkillGroups renders every group as a list of its items", () => {
  render(<SkillGroups />);
  expect(screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual(
    skillGroups.map((group) => group.name),
  );
  for (const group of skillGroups) {
    const entry = screen.getByRole("heading", { name: group.name }).closest("li");
    if (!entry) throw new Error(`Missing skill group: ${group.name}`);
    expect(
      within(entry)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual(group.items);
  }
});

test("Education renders each degree's dates, graduation label and GPA from content", () => {
  render(<Education />);
  expect(screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual(
    education.map((degree) => degree.degree),
  );
  for (const degree of education) {
    const entry = screen.getByRole("heading", { name: degree.degree }).closest("li");
    if (!entry) throw new Error(`Missing degree: ${degree.degree}`);
    expect([...entry.querySelectorAll("time")].map((date) => date.dateTime)).toEqual([
      degree.start,
      degree.end ?? degree.expected,
    ]);
    expect(
      within(entry).getByText(`GPA ${degree.gpa.value.toFixed(3)} out of ${degree.gpa.scale.toFixed(3)}`),
    ).toBeTruthy();
    if (degree.showGraduation) {
      expect(within(entry).getByText("Graduated").querySelector("time")?.dateTime).toBe(degree.end);
      expect(entry.textContent).not.toMatch(/expected|present/i);
    }
    if (degree.expected) expect(within(entry).getByText("Expected graduation")).toBeTruthy();
  }
});
