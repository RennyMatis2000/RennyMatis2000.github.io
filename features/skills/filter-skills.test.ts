import { describe, expect, test } from "vitest";
import { projects, skillGroups, slug, type Project, type SkillGroup } from "../../content";
import { availableSkillGroups, filterSkills, mapToolToGroups } from "./filter-skills";

const projectsWithExtra: readonly Project[] = [
  ...projects,
  {
    ...projects[0],
    slug: slug("extra-fixture"),
    title: "Extra fixture project",
    stack: ["SQL", "Python", "React"],
  },
];

describe("mapToolToGroups", () => {
  test("maps every tool across all configured projects to at least one skill group with zero orphans", () => {
    for (const project of projects) {
      for (const tool of project.stack) {
        const matched = mapToolToGroups(tool, skillGroups);
        expect(matched.length, `${project.title} tool "${tool}" mapped`).toBeGreaterThan(0);
      }
    }
  });

  test("maps project-specific stack synonyms to the expected groups", () => {
    const cases: readonly (readonly [string, readonly string[]])[] = [
      ["TypeScript", ["Programming"]],
      ["TLA+", ["Programming"]],
      ["JavaFX (FXML)", ["Programming"]],
      ["JSON", ["Programming"]],
      ["FastAPI", ["Web development"]],
      ["Atlassian Forge", ["Web development"]],
      ["Jira and Confluence APIs", ["Web development"]],
      ["Power BI (PBIR and TMDL)", ["Data and databases"]],
      ["DAX", ["Data and databases"]],
      ["pandas", ["Data and databases"]],
      ["Forge SQL", ["Data and databases"]],
      ["Machine learning", ["AI and machine learning"]],
      ["MCP server", ["AI and machine learning"]],
      ["Cloudflare Workers AI", ["AI and machine learning"]],
      ["pytest", ["Analysis and delivery"]],
      ["Vitest", ["Analysis and delivery"]],
      ["JUnit 5", ["Analysis and delivery"]],
      ["Maven", ["Analysis and delivery"]],
    ];

    for (const [tool, expectedGroups] of cases) {
      expect(mapToolToGroups(tool, skillGroups), tool).toEqual(expectedGroups);
    }
  });

  test("maps standard exact and token-boundary matches without false positives", () => {
    expect(mapToolToGroups("Python", skillGroups)).toEqual(["Programming"]);
    expect(mapToolToGroups("Java", skillGroups)).toEqual(["Programming"]);
    expect(mapToolToGroups("C#", skillGroups)).toEqual(["Programming"]);
    expect(mapToolToGroups("JavaScript", skillGroups)).toEqual(["Web development"]);
    expect(mapToolToGroups("HTML", skillGroups)).toEqual(["Web development"]);
    expect(mapToolToGroups("CSS", skillGroups)).toEqual(["Web development"]);
    expect(mapToolToGroups("Flask", skillGroups)).toEqual(["Web development"]);
    expect(mapToolToGroups("REST API", skillGroups)).toEqual(["Web development"]);
    expect(mapToolToGroups("React", skillGroups)).toEqual(["Web development"]);
    expect(mapToolToGroups("SQL", skillGroups)).toEqual(["Data and databases"]);
    expect(mapToolToGroups("SQLite over JDBC", skillGroups)).toEqual(["Data and databases"]);
    expect(mapToolToGroups("Databricks AI/BI dashboards", skillGroups)).toEqual([
      "Data and databases",
      "AI and machine learning",
    ]);
    expect(mapToolToGroups("Flask-SQLAlchemy", skillGroups)).toEqual(["Web development", "Data and databases"]);
  });
});

describe("availableSkillGroups", () => {
  test("excludes groups with no matching tools in projectList, such as Professional skills", () => {
    const available = availableSkillGroups(projects, skillGroups);
    expect(available.map((group) => group.name)).toEqual([
      "Programming",
      "Web development",
      "Data and databases",
      "AI and machine learning",
      "Analysis and delivery",
    ]);
    expect(available.some((group) => group.name === "Professional skills")).toBe(false);
  });

  test("includes new custom groups dynamically when a project uses their tools", () => {
    const customGroups: readonly SkillGroup[] = [
      ...skillGroups,
      { name: "Cloud infrastructure", items: ["Terraform", "Docker"] },
    ];
    const extended: readonly Project[] = [
      ...projects,
      { ...projects[0], slug: slug("infra"), title: "Infra project", stack: ["Terraform"] },
    ];

    const available = availableSkillGroups(extended, customGroups);
    expect(available.map((group) => group.name)).toContain("Cloud infrastructure");
  });
});

describe("filterSkills", () => {
  test("all filter returns every project and its full stack", () => {
    const result = filterSkills(projects, skillGroups, { kind: "all" });
    expect(result.columns).toHaveLength(projects.length);
    for (const [index, project] of projects.entries()) {
      expect(result.columns[index]?.project.slug).toBe(project.slug);
      expect(result.columns[index]?.tools).toEqual(project.stack);
    }
    expect(result.announcement).toBe(`Showing all ${projects.length} projects`);
  });

  test("project filter returns only the selected project with its full tool list", () => {
    const result = filterSkills(projects, skillGroups, { kind: "project", slug: "second-earth" });
    expect(result.columns).toHaveLength(1);
    expect(result.columns[0]?.project.title).toBe("Second Earth");
    expect(result.columns[0]?.tools).toEqual(["Power BI (PBIR and TMDL)", "DAX", "Python", "pandas", "pytest"]);
    expect(result.announcement).toBe("Showing 5 tools used in Second Earth");
  });

  test("group filter returns only projects with tools in that group and only matching tools inside each", () => {
    const sample = projects.filter(({ slug }) =>
      ["second-earth", "breakout-bubble", "capstone", "foodievent", "smartcookie"].includes(slug),
    );
    const dataResult = filterSkills(sample, skillGroups, { kind: "group", name: "Data and databases" });
    expect(dataResult.columns.map((column) => column.project.slug)).toEqual([
      "second-earth",
      "breakout-bubble",
      "capstone",
      "foodievent",
      "smartcookie",
    ]);
    expect(dataResult.columns[0]?.tools).toEqual(["Power BI (PBIR and TMDL)", "DAX", "pandas"]);
    expect(dataResult.columns[1]?.tools).toEqual(["Forge SQL"]);
    expect(dataResult.columns[2]?.tools).toEqual(["Databricks AI/BI dashboards"]);
    expect(dataResult.columns[3]?.tools).toEqual(["Flask-SQLAlchemy"]);
    expect(dataResult.columns[4]?.tools).toEqual(["SQLite over JDBC"]);
    expect(dataResult.announcement).toBe(`Showing Data and databases tools across ${sample.length} projects`);

    const aiResult = filterSkills(sample, skillGroups, { kind: "group", name: "AI and machine learning" });
    expect(aiResult.columns.map((column) => column.project.slug)).toEqual(["breakout-bubble", "capstone"]);
    expect(aiResult.columns[0]?.tools).toEqual(["Cloudflare Workers AI"]);
    expect(aiResult.columns[1]?.tools).toEqual(["MCP server", "Databricks AI/BI dashboards", "Machine learning"]);
    expect(aiResult.announcement).toBe("Showing AI and machine learning tools across 2 projects");
  });

  test("Professional skills reports the group size without attributing its skills to projects", () => {
    const result = filterSkills(projects, skillGroups, { kind: "group", name: "Professional skills" });
    expect(result.columns).toEqual([]);
    expect(result.announcement).toBe("Professional skills · 5 skills");
  });

  test("works dynamically with an extended project list without hardcoded counts", () => {
    const allResult = filterSkills(projectsWithExtra, skillGroups, { kind: "all" });
    expect(allResult.columns).toHaveLength(projectsWithExtra.length);
    expect(allResult.announcement).toBe(`Showing all ${projectsWithExtra.length} projects`);

    const webResult = filterSkills(projectsWithExtra, skillGroups, { kind: "group", name: "Web development" });
    const base = filterSkills(projects, skillGroups, { kind: "group", name: "Web development" });
    expect(webResult.columns.slice(0, -1)).toEqual(base.columns);
    expect(webResult.columns.at(-1)?.project.slug).toBe("extra-fixture");
    expect(webResult.columns.at(-1)?.tools).toEqual(["React"]);
    expect(webResult.announcement).toBe(`Showing Web development tools across ${base.columns.length + 1} projects`);
  });
});
