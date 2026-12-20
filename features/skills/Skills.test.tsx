import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { projects, skillGroups, slug, type Project, type SkillGroup } from "../../content";
import { filterSkills } from "./filter-skills";
import { Skills } from "./Skills";

afterEach(cleanup);

function matching(name: string) {
  return filterSkills(projects, skillGroups, { kind: "group", name }).columns.map(({ project }) => project.title);
}

const projectsWithExtra: readonly Project[] = [
  ...projects,
  {
    ...projects[0],
    slug: slug("extra-fixture"),
    title: "Extra fixture project",
    stack: ["SQL", "Python", "TypeScript"],
  },
];

test("Skills renders one column per project in content order and every skill group", () => {
  render(<Skills />);

  const byProject = screen.getByRole("region", { name: "Tools by project" });
  const projectHeadings = within(byProject).getAllByRole("heading", { level: 4 });
  expect(projectHeadings.map((heading) => heading.textContent)).toEqual(projects.map(({ title }) => title));

  for (const project of projects) {
    const column = within(byProject).getByRole("heading", { level: 4, name: project.title }).closest("li");
    if (column === null) throw new Error(`Missing column for ${project.title}`);
    expect(
      within(column)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual([...project.stack]);
  }

  const groupsRegion = screen.getByRole("region", { name: "Skill groups" });
  const groupHeadings = within(groupsRegion).getAllByRole("heading", { level: 4 });
  expect(groupHeadings.map((heading) => heading.textContent)).toEqual(skillGroups.map(({ name }) => name));

  for (const group of skillGroups) {
    const entry = within(groupsRegion).getByRole("heading", { level: 4, name: group.name }).closest("li");
    if (entry === null) throw new Error(`Missing skill group ${group.name}`);
    expect(
      within(entry)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual([...group.items]);
  }
});

test("Skills exposes All, By project, and all By stack filter controls with polite status updates", () => {
  render(<Skills />);

  const byProject = screen.getByRole("region", { name: "Tools by project" });
  const allButton = within(byProject).getByRole("button", { name: "Show all" });
  expect(allButton.getAttribute("aria-pressed")).toBe("true");

  const select = within(byProject).getByRole("combobox", { name: "By project" });
  expect(
    within(select)
      .getAllByRole("option")
      .slice(1)
      .map((o) => o.textContent),
  ).toEqual(projects.map((p) => p.title));
  const tiles = within(byProject).getByRole("group", { name: "By stack" });
  expect(
    within(tiles)
      .getAllByRole("button")
      .map((b) => b.querySelector("span")?.textContent),
  ).toEqual(skillGroups.map((g) => g.name));
  const buttons = within(tiles).getAllByRole("button");
  expect(buttons.map((button) => button.querySelector("small")?.textContent)).toEqual(
    skillGroups.map((group) => {
      const count = matching(group.name).length;
      return count ? count + " project" + (count === 1 ? "" : "s") : group.items.length + " skills";
    }),
  );
  for (const button of buttons) {
    expect(button.querySelectorAll('svg[aria-hidden="true"][focusable="false"]')).toHaveLength(1);
    expect(button.getAttribute("aria-controls")).toBe(select.getAttribute("aria-controls"));
  }
  const professional = within(tiles).getByRole("button", { name: /^Professional skills / });
  fireEvent.click(professional);
  expect(within(byProject).queryAllByRole("link")).toHaveLength(0);
  expect(
    within(byProject)
      .getAllByRole("listitem")
      .map((i) => i.textContent),
  ).toEqual(skillGroups.find((g) => g.name === "Professional skills")?.items);
  fireEvent.click(professional);
  const status = within(byProject).getByRole("status");
  expect(status.getAttribute("aria-live")).toBe("polite");
  expect(status.getAttribute("aria-atomic")).toBe("true");
  expect(status.textContent).toBe(`Showing all ${projects.length} projects`);
});

test("Skills filters by project, by stack group, and resets with All", () => {
  render(<Skills />);

  const byProject = screen.getByRole("region", { name: "Tools by project" });
  const status = within(byProject).getByRole("status");

  const selector = within(byProject).getByRole("combobox");
  const web = within(byProject).getByRole("button", { name: /^Web development / });
  fireEvent.click(web);
  const tags = within(byProject).getByRole("list", { name: "Web development" });
  expect(
    within(tags)
      .getAllByRole("listitem")
      .map((item) => item.textContent),
  ).toEqual(skillGroups.find(({ name }) => name === "Web development")?.items);
  const firstProject = within(byProject).getByRole("link", { name: "Breakout Bubble" });
  expect(tags.compareDocumentPosition(firstProject) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(
    within(byProject)
      .getAllByRole("link")
      .map((link) => link.textContent),
  ).toEqual(matching("Web development"));
  fireEvent.change(selector, { target: { value: "second-earth" } });
  expect(web.getAttribute("aria-pressed")).toBe("false");
  expect(within(byProject).queryByRole("list", { name: "Web development" })).toBeNull();
  expect(within(byProject).getByRole("status")).toBe(status);
  expect(within(byProject).getByRole("button", { name: "Show all" }).getAttribute("aria-pressed")).toBe("false");
  expect(
    within(byProject)
      .getAllByRole("heading", { level: 4 })
      .map((h) => h.textContent),
  ).toEqual(["Second Earth"]);
  const secondEarthColumn = within(byProject).getByRole("heading", { level: 4, name: "Second Earth" }).closest("li");
  if (secondEarthColumn === null) throw new Error("Missing Second Earth column");
  expect(
    within(secondEarthColumn)
      .getAllByRole("listitem")
      .map((item) => item.textContent),
  ).toEqual(["Power BI (PBIR and TMDL)", "DAX", "Python", "pandas", "pytest"]);
  expect(status.textContent).toBe("Showing 5 tools used in Second Earth");

  const dataButton = within(byProject).getByRole("button", { name: /^Data and databases / });
  fireEvent.click(dataButton);
  expect(dataButton.getAttribute("aria-pressed")).toBe("true");
  expect(selector.getAttribute("aria-controls")).toBe(dataButton.getAttribute("aria-controls"));
  expect(status.textContent).toBe(
    `Showing Data and databases tools across ${matching("Data and databases").length} projects`,
  );

  const capstoneColumn = within(byProject)
    .getByRole("heading", { level: 4, name: "Student Risk and Advisor Briefing" })
    .closest("li");
  if (capstoneColumn === null) throw new Error("Missing Capstone column");
  expect(
    within(capstoneColumn)
      .getAllByRole("listitem")
      .map((item) => item.textContent),
  ).toEqual(["Databricks AI/BI dashboards"]);

  const aiButton = within(byProject).getByRole("button", { name: /^AI and machine learning / });
  fireEvent.click(aiButton);
  expect(aiButton.getAttribute("aria-pressed")).toBe("true");
  expect(
    within(byProject)
      .getAllByRole("heading", { level: 4 })
      .map((h) => h.textContent),
  ).toEqual(matching("AI and machine learning"));
  expect(status.textContent).toBe(
    `Showing AI and machine learning tools across ${matching("AI and machine learning").length} projects`,
  );

  fireEvent.click(within(byProject).getByRole("button", { name: "Show all" }));
  expect(within(byProject).getByRole("button", { name: "Show all" }).getAttribute("aria-pressed")).toBe("true");
  expect(within(byProject).getAllByRole("heading", { level: 4 })).toHaveLength(projects.length);
  expect(status.textContent).toBe(`Showing all ${projects.length} projects`);
});

test("Skills renders one column per entry and filters dynamically for an extended project list without hardcoding a count", () => {
  const extendedGroups: readonly SkillGroup[] = [
    ...skillGroups,
    { name: "Cloud infrastructure", items: ["Terraform"] },
  ];
  const extendedProjects: readonly Project[] = [
    ...projectsWithExtra,
    {
      ...projects[0],
      slug: slug("cloud-fixture"),
      title: "Cloud fixture project",
      stack: ["Terraform", "Python"],
    },
  ];

  render(<Skills projectList={extendedProjects} groups={extendedGroups} />);

  const byProject = screen.getByRole("region", { name: "Tools by project" });
  const projectHeadings = within(byProject).getAllByRole("heading", { level: 4 });
  expect(projectHeadings).toHaveLength(extendedProjects.length);
  expect(projectHeadings.map((heading) => heading.textContent)).toEqual(extendedProjects.map(({ title }) => title));

  const cloudButton = within(byProject).getByRole("button", { name: /^Cloud infrastructure / });
  fireEvent.click(cloudButton);
  expect(
    within(byProject)
      .getAllByRole("heading", { level: 4 })
      .map((h) => h.textContent),
  ).toEqual(["Cloud fixture project"]);
  expect(within(byProject).getByRole("status").textContent).toBe("Showing Cloud infrastructure tools across 1 project");
});

test("Skills keeps All beside the status line and links each project column heading to its project page", () => {
  render(<Skills />);

  const byProject = screen.getByRole("region", { name: "Tools by project" });
  const allButton = within(byProject).getByRole("button", { name: "Show all" });
  const status = within(byProject).getByRole("status");
  expect(allButton.parentElement).toBe(status.parentElement?.parentElement);
  expect(
    within(byProject)
      .getAllByRole("group")
      .map((group) => group.contains(allButton)),
  ).toEqual([false]);

  for (const project of projects) {
    const heading = within(byProject).getByRole("heading", { level: 4, name: project.title });
    const link = within(heading).getByRole("link", { name: project.title });
    expect(link.getAttribute("href")).toBe(`/projects/${project.slug}/`);
    expect(link.querySelector("[data-link-arrow]")?.getAttribute("data-link-arrow")).toBe("forward");
    expect(link.textContent).toBe(project.title);
  }
});

test("Skills updates the same grid in place and marks a focused layout for one or two matches", () => {
  const sample = projects.filter(({ slug }) => ["second-earth", "breakout-bubble", "capstone"].includes(slug));
  render(<Skills projectList={sample} />);

  const byProject = screen.getByRole("region", { name: "Tools by project" });
  const grid = byProject.querySelector("ol");
  if (grid === null) throw new Error("Missing project grid");
  expect(grid.hasAttribute("data-focused")).toBe(false);

  fireEvent.change(within(byProject).getByRole("combobox"), { target: { value: "second-earth" } });
  expect(byProject.querySelector("ol")).toBe(grid);
  expect(grid.getAttribute("data-focused")).toBe("one");
  expect(grid.className).not.toMatch(/animated/);

  fireEvent.click(within(byProject).getByRole("button", { name: /^AI and machine learning / }));
  expect(byProject.querySelector("ol")).toBe(grid);
  expect(grid.getAttribute("data-focused")).toBe("two");

  fireEvent.click(within(byProject).getByRole("button", { name: /^Data and databases / }));
  expect(byProject.querySelector("ol")).toBe(grid);
  expect(grid.hasAttribute("data-focused")).toBe(false);
  expect(
    within(grid)
      .getAllByRole("link")
      .map((link) => link.getAttribute("href")),
  ).toEqual(sample.map(({ slug: projectSlug }) => `/projects/${projectSlug}/`));
});
