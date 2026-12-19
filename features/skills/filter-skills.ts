import type { SkillGroup } from "../../content";

/** Minimal project shape needed for skills filtering and tool-to-group mapping. */
export type SkillsProject = {
  readonly slug: string;
  readonly title: string;
  readonly stack: readonly string[];
};

/** Filter mode for the Skills section's Tools by project grid. */
export type SkillsFilter =
  | { readonly kind: "all" }
  | { readonly kind: "project"; readonly slug: string }
  | { readonly kind: "group"; readonly name: string };

/** One visible project column and its filtered tools for the active filter. */
export type FilteredProjectColumn<T extends SkillsProject = SkillsProject> = {
  readonly project: T;
  readonly tools: readonly string[];
};

/** Result of applying a skills filter to a project list and skill groups. */
export type SkillsFilterResult<T extends SkillsProject = SkillsProject> = {
  readonly columns: readonly FilteredProjectColumn<T>[];
  readonly announcement: string;
};

const TOOL_SYNONYMS: Readonly<Record<string, readonly string[]>> = {
  typescript: ["Programming"],
  "tla+": ["Programming"],
  javafx: ["Programming"],
  json: ["Programming"],
  fastapi: ["Web development"],
  "atlassian forge": ["Web development"],
  "jira and confluence apis": ["Web development"],
  "rest api": ["Web development"],
  react: ["Web development"],
  "next.js": ["Web development"],
  "power bi": ["Data and databases"],
  dax: ["Data and databases"],
  pandas: ["Data and databases"],
  "forge sql": ["Data and databases"],
  "machine learning": ["AI and machine learning"],
  "mcp server": ["AI and machine learning"],
  "cloudflare workers ai": ["AI and machine learning"],
  pytest: ["Analysis and delivery"],
  vitest: ["Analysis and delivery"],
  "junit 5": ["Analysis and delivery"],
  maven: ["Analysis and delivery"],
};

function normalize(value: string): string {
  return value.toLowerCase().trim().replace(/\s+/g, " ");
}

const SEPARATORS = new Set([" ", "(", ")", "[", "]", "{", "}", ",", ";", ":", "/", "-"]);

function isBoundary(text: string, index: number): boolean {
  if (index < 0 || index >= text.length) return true;
  const ch = text[index];
  return ch !== undefined && SEPARATORS.has(ch);
}

function containsTerm(haystack: string, needle: string): boolean {
  const normalizedHaystack = normalize(haystack);
  const normalizedNeedle = normalize(needle);
  if (normalizedNeedle === "") return false;
  if (normalizedHaystack === normalizedNeedle) return true;
  let fromIndex = 0;
  while (fromIndex <= normalizedHaystack.length - normalizedNeedle.length) {
    const matchIndex = normalizedHaystack.indexOf(normalizedNeedle, fromIndex);
    if (matchIndex === -1) return false;
    if (
      isBoundary(normalizedHaystack, matchIndex - 1) &&
      isBoundary(normalizedHaystack, matchIndex + normalizedNeedle.length)
    ) {
      return true;
    }
    fromIndex = matchIndex + 1;
  }
  return false;
}

function matchesGroup(tool: string, group: SkillGroup): boolean {
  const normalizedTool = normalize(tool);
  const normalizedGroupName = normalize(group.name);
  if (normalizedTool === normalizedGroupName) return true;
  if (normalizedTool.includes(" ") && containsTerm(group.name, tool)) return true;

  for (const item of group.items) {
    if (containsTerm(tool, item)) return true;
    const normalizedItem = normalize(item);
    if (normalizedItem.length > 3 && normalizedItem.endsWith("s") && containsTerm(tool, normalizedItem.slice(0, -1))) {
      return true;
    }
    if (normalizedTool.length > 3 && normalizedTool.endsWith("s") && containsTerm(item, normalizedTool.slice(0, -1))) {
      return true;
    }
  }

  for (const [term, groupNames] of Object.entries(TOOL_SYNONYMS)) {
    if (containsTerm(tool, term) && groupNames.some((name) => normalize(name) === normalizedGroupName)) {
      return true;
    }
  }

  return false;
}

/** Returns the names of every group in `groups` that `tool` maps to. */
export function mapToolToGroups(tool: string, groups: readonly SkillGroup[]): readonly string[] {
  return groups.filter((group) => matchesGroup(tool, group)).map((group) => group.name);
}

/** Returns the subset of `groups` that match at least one tool in `projectList`. */
export function availableSkillGroups(
  projectList: readonly SkillsProject[],
  groups: readonly SkillGroup[],
): readonly SkillGroup[] {
  return groups.filter((group) =>
    projectList.some((project) => project.stack.some((tool) => matchesGroup(tool, group))),
  );
}

function plural(count: number, singular: string, pluralForm: string): string {
  return count === 1 ? singular : pluralForm;
}

/** Shared by the live status and its responsive sizing text. */
export function projectAnnouncement({ stack, title }: SkillsProject): string {
  return `Showing ${stack.length} ${plural(stack.length, "tool", "tools")} used in ${title}`;
}

/** Returns full tool lists for all projects or the selected project without matching categories again. */
export function filterProjects<T extends SkillsProject>(
  projectList: readonly T[],
  slug?: string,
): SkillsFilterResult<T> {
  const projects = slug === undefined ? projectList : projectList.filter((project) => project.slug === slug);
  const columns = projects.map((project) => ({ project, tools: project.stack }));
  if (slug === undefined) {
    return {
      columns,
      announcement: `Showing all ${columns.length} ${plural(columns.length, "project", "projects")}`,
    };
  }
  return { columns, announcement: projects[0] === undefined ? "Showing 0 tools" : projectAnnouncement(projects[0]) };
}

/** Resolves a filter to the matching tools and a status announcement. */
export function filterSkills<T extends SkillsProject>(
  projectList: readonly T[],
  groups: readonly SkillGroup[],
  filter: SkillsFilter,
): SkillsFilterResult<T> {
  if (filter.kind !== "group") return filterProjects(projectList, filter.kind === "project" ? filter.slug : undefined);

  const targetGroup = groups.find((group) => group.name === filter.name);
  const columns =
    targetGroup === undefined
      ? []
      : projectList
          .map((project) => ({
            project,
            tools: project.stack.filter((tool) => matchesGroup(tool, targetGroup)),
          }))
          .filter((column) => column.tools.length > 0);
  if (targetGroup && columns.length === 0) {
    const count = targetGroup.items.length;
    return {
      columns,
      announcement: `${targetGroup.name} · ${count} ${plural(count, "skill", "skills")}`,
    };
  }
  const announcement = `Showing ${filter.name} tools across ${columns.length} ${plural(
    columns.length,
    "project",
    "projects",
  )}`;
  return { columns, announcement };
}
