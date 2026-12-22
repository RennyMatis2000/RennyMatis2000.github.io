import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { contactLinks, education, profile, projects, referees, roles, siteOrigin, skillGroups } from "../../content";
import { ResumeDocument, resumeTitle } from "./index";

afterEach(cleanup);

test("prints the shared profile and its four labelled contact links", () => {
  render(<ResumeDocument />);
  const heading = screen.getByRole("heading", { level: 1 });
  expect(heading.textContent).toBe(resumeTitle);
  for (const line of [profile.claim, ...profile.intro]) {
    expect(screen.getByText(line)).toBeTruthy();
  }
  const header = heading.closest("header");
  if (!header) throw new Error("Missing resume header");
  const links = within(header).getAllByRole("link");
  expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
    [profile.email, contactLinks.email.href],
    [siteOrigin, `${siteOrigin}/`],
    [profile.github, contactLinks.github.href],
    [profile.linkedin, contactLinks.linkedin.href],
  ]);
  expect(
    within(header)
      .getAllByRole("listitem")
      .map((item) => item.textContent),
  ).toEqual([
    `Email: ${profile.email}`,
    `Portfolio Website: ${siteOrigin}`,
    `GitHub: ${profile.github}`,
    `LinkedIn: ${profile.linkedin}`,
  ]);
});

test("links the selected projects to public repositories and prints each contribution", () => {
  render(<ResumeDocument />);
  const section = within(screen.getByRole("region", { name: "Selected projects" }));
  expect(section.getAllByRole("link").map((link) => link.textContent)).toEqual([
    "Second Earth",
    "Breakout Bubble",
    "FoodieVent",
    "SmartCookie",
  ]);
  for (const project of projects.filter(({ resumeSummary }) => resumeSummary)) {
    expect(project.repo.visibility).toBe("public");
    const link = section.getByRole("link", { name: project.title });
    expect(link.getAttribute("href")).toBe(project.repo.url);
    expect(link.closest("article")?.textContent).toContain(project.resumeSummary);
  }
});

test("prints every role, skill group, degree and referee from content", () => {
  render(<ResumeDocument />);

  const experience = within(screen.getByRole("region", { name: "Experience" }));
  expect(experience.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual(
    roles.map(({ title }) => title),
  );
  for (const { title, org, start, end, bullets } of roles) {
    const entry = experience.getByRole("heading", { name: title }).closest("article");
    if (!entry) throw new Error(`Missing role ${title}`);
    expect(within(entry).getByText(org)).toBeTruthy();
    expect([...entry.querySelectorAll("time")].map((time) => time.dateTime)).toEqual(
      end === "present" ? [start] : [start, end],
    );
    if (end === "present") expect(within(entry).getByText(/Present/)).toBeTruthy();
    expect(
      within(entry)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual(bullets);
  }

  const skills = within(screen.getByRole("region", { name: "Skills" }));
  expect(
    skills
      .getAllByRole("article")
      .map((entry) => [
        within(entry).getByRole("heading").textContent,
        within(entry).getByRole("paragraph").textContent,
      ]),
  ).toEqual(skillGroups.map(({ name, items }) => [name, items.join(", ")]));

  const degrees = within(screen.getByRole("region", { name: "Education" }));
  expect(degrees.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual(
    education.map(({ degree }) => degree),
  );
  for (const { degree, institution, start, end, expected, showGraduation, gpa, honours } of education) {
    const entry = degrees.getByRole("heading", { name: degree }).closest("article");
    if (!entry) throw new Error(`Missing degree ${degree}`);
    expect(within(entry).getByText(institution)).toBeTruthy();
    expect([...entry.querySelectorAll("time")].map((time) => time.dateTime)).toEqual([start, end ?? expected]);
    expect(entry.textContent).toContain(`GPA ${gpa.value.toFixed(3)} out of ${gpa.scale.toFixed(3)}`);
    if (showGraduation) {
      expect(
        within(entry)
          .getByText(/Graduated/)
          .querySelectorAll("time")[1]?.dateTime,
      ).toBe(end);
      expect(entry.textContent).not.toMatch(/expected|present/i);
    }
    expect(
      within(entry)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual(honours);
  }

  const references = within(screen.getByRole("region", { name: "Referees" }));
  expect(
    references.getAllByRole("article").map((entry) => [
      within(entry).getByRole("heading").textContent,
      ...within(entry)
        .getAllByRole("paragraph")
        .map((paragraph) => paragraph.textContent),
    ]),
  ).toEqual(referees.map(({ name, role, org }) => [name, `${role}, ${org}`]));
  expect(references.getByText("Contact details available on request")).toBeTruthy();
});
