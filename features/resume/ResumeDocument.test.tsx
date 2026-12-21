import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import {
  contactLinks,
  education,
  profile,
  projects,
  referees,
  resumeProfiles,
  roles,
  siteOrigin,
  skillGroups,
} from "../../content";
import { ResumeDocument } from "./index";

afterEach(cleanup);

test("prints the shared profile and its four labelled contact links", () => {
  render(<ResumeDocument />);
  const heading = screen.getByRole("heading", { level: 1 });
  expect(heading.textContent).toBe(profile.name);
  for (const line of [profile.claim, profile.summary]) {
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

test("places selected public projects between the capstone and other employment", () => {
  render(<ResumeDocument />);
  expect(screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)).toEqual([
    "Profile",
    "Technical skills",
    "Education",
    "Relevant experience",
    "Selected projects",
    "Other employment",
    "Referees",
  ]);
  const selected = within(screen.getByRole("region", { name: "Selected projects" }));
  const links = selected.getAllByRole("link");
  expect(links.map((link) => link.textContent)).toEqual(["FoodieVent", "SmartCookie", "Second Earth"]);
  for (const link of links) {
    const project = projects.find(({ title }) => title === link.textContent);
    expect(project?.repo.visibility).toBe("public");
    expect(link.getAttribute("href")).toBe(project?.repo.url);
    expect(link.closest("article")?.querySelector("p")?.textContent).toBe(project?.resumeSummary);
  }
  expect(selected.getByText(/20 JUnit tests/).textContent).toContain("getters and setters");
});

test.each(["data", "systems"] as const)("prioritises evidence for the %s resume", (variant) => {
  render(<ResumeDocument variant={variant} />);
  const focus = resumeProfiles[variant];
  expect(screen.getByText(focus.claim)).toBeTruthy();
  expect(screen.getByText(focus.summary)).toBeTruthy();
  const skills = screen.getByRole("region", { name: "Technical skills" });
  expect(skills.querySelector("strong")?.textContent).toBe(focus.firstSkillGroup);
  const selected = within(screen.getByRole("region", { name: "Selected projects" }));
  expect(selected.getAllByRole("link").map((link) => link.textContent)).toEqual(
    variant === "data" ? ["Second Earth", "FoodieVent"] : ["FoodieVent", "Second Earth"],
  );
});

test("keeps WIL separate and compresses the restaurant job to its title, employer and dates", () => {
  render(<ResumeDocument />);
  for (const { title, org, start, end, bullets, resumePlacement } of roles) {
    const experience = within(
      screen.getByRole("region", { name: resumePlacement === "relevant" ? "Relevant experience" : "Other employment" }),
    );
    const entry = experience.getByRole("heading", { name: title }).closest("article");
    if (!entry) throw new Error(`Missing role ${title}`);
    expect(within(entry).getByText(org)).toBeTruthy();
    expect([...entry.querySelectorAll("time")].map((time) => time.dateTime)).toEqual(
      end === "present" ? [start] : [start, end],
    );
    if (end === "present") expect(within(entry).getByText(/Present/)).toBeTruthy();
    expect(
      within(entry)
        .queryAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual(org === "O&Bowl Robina" ? [] : bullets);
  }
});

test("prints technical skills, degrees and public referee details", () => {
  render(<ResumeDocument />);
  const skills = within(screen.getByRole("region", { name: "Technical skills" }));
  expect(skills.getAllByRole("paragraph").map((entry) => entry.textContent)).toEqual(
    skillGroups
      .filter(({ name }) => name !== "Professional skills")
      .map(({ name, items }) => `${name} · ${items.join(", ")}`),
  );

  const degrees = within(screen.getByRole("region", { name: "Education" }));
  expect(degrees.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual(
    education.map(({ degree }) => degree),
  );
  for (const { degree, institution, start, end, expected, showGraduation, gpa, honours } of education) {
    const entry = degrees.getByRole("heading", { name: degree }).closest("article");
    if (!entry) throw new Error(`Missing degree ${degree}`);
    expect(entry.textContent).toContain(institution);
    expect([...entry.querySelectorAll("time")].map((time) => time.dateTime)).toEqual([start, end ?? expected]);
    expect(entry.textContent).toContain(`GPA ${gpa.value}/${gpa.scale}`);
    if (showGraduation) {
      expect(entry.textContent).toContain("Graduated December 2026");
      expect(entry.textContent).not.toMatch(/expected|present/i);
    }
    for (const honour of honours) expect(within(entry).getByText(honour)).toBeTruthy();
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
