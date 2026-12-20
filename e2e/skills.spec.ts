import { expect, test, type Locator, type Page } from "@playwright/test";
import { projects, skillGroups } from "../content";
import { stubDemoVideo } from "./demo-video";

const expectedStackFilters = [
  "Programming",
  "Web development",
  "Data and databases",
  "AI and machine learning",
  "Analysis and delivery",
] as const;

const knownGroupResults: Readonly<
  Record<(typeof expectedStackFilters)[number], readonly (readonly [string, readonly string[]])[]>
> = {
  Programming: [
    ["Second Earth", ["Python"]],
    ["Breakout Bubble", ["TypeScript", "TLA+"]],
    ["Student Risk and Advisor Briefing", ["Python"]],
    ["FoodieVent", ["Python"]],
    ["SmartCookie", ["Java", "JavaFX (FXML)", "JSON"]],
  ],
  "Web development": [
    ["Breakout Bubble", ["Atlassian Forge", "Jira and Confluence APIs"]],
    ["Student Risk and Advisor Briefing", ["FastAPI", "REST API"]],
    [
      "FoodieVent",
      ["Flask", "Flask-SQLAlchemy", "Flask-Login", "Flask-WTF", "Flask-Bcrypt", "Bootstrap-Flask", "HTML", "CSS"],
    ],
  ],
  "Data and databases": [
    ["Second Earth", ["Power BI (PBIR and TMDL)", "DAX", "pandas"]],
    ["Breakout Bubble", ["Forge SQL"]],
    ["Student Risk and Advisor Briefing", ["Databricks AI/BI dashboards"]],
    ["FoodieVent", ["Flask-SQLAlchemy"]],
    ["SmartCookie", ["SQLite over JDBC"]],
  ],
  "AI and machine learning": [
    ["Breakout Bubble", ["Cloudflare Workers AI"]],
    ["Student Risk and Advisor Briefing", ["MCP server", "Databricks AI/BI dashboards", "Machine learning"]],
  ],
  "Analysis and delivery": [
    ["Second Earth", ["pytest"]],
    ["Breakout Bubble", ["Vitest"]],
    ["SmartCookie", ["JUnit 5", "Maven"]],
  ],
};

const knownTitles = new Set(
  Object.values(knownGroupResults)
    .flat()
    .map(([title]) => title),
);

for (const javaScriptEnabled of [true, false]) {
  test.describe(`Skills with JavaScript ${javaScriptEnabled ? "on" : "off"}`, () => {
    test.use({ viewport: { width: 1440, height: 900 }, javaScriptEnabled });

    test("shows one column per project in content order with its stack, followed by every skill group", async ({
      page,
    }) => {
      await page.goto("/#skills");
      const section = page.getByRole("region", { name: "Skills", exact: true });
      await expect(section.getByRole("heading", { level: 2 })).toHaveText("How I build.");

      const byProject = section.getByRole("region", { name: "Tools by project" });
      const filters = byProject.locator("[data-skills-filters]");
      if (javaScriptEnabled) {
        await expect(filters.getByRole("combobox")).toBeVisible();
      } else {
        await expect(filters).toBeHidden();
        await expect(byProject.getByRole("button")).toHaveCount(0);
      }

      const projectHeadings = byProject.getByRole("heading", { level: 4 });
      await expect(projectHeadings).toHaveText(projects.map(({ title }) => title));
      for (const project of projects) {
        const link = byProject
          .getByRole("heading", { level: 4, name: project.title, exact: true })
          .getByRole("link", { name: project.title, exact: true });
        await expect(link).toHaveAttribute("href", `/projects/${project.slug}/`);
        const linkBox = await link.boundingBox();
        expect(linkBox?.height, `${project.title} heading link height`).toBeGreaterThanOrEqual(44);
      }

      const columnBoxes: Array<{ x: number; y: number; width: number; height: number }> = [];
      for (const project of projects) {
        const heading = page.getByRole("heading", { level: 4, name: project.title, exact: true });
        const column = byProject.getByRole("listitem").filter({ has: heading });
        await expect(column.getByRole("listitem")).toHaveText([...project.stack]);
        const box = await column.boundingBox();
        if (box === null) throw new Error(`Missing box for ${project.title}`);
        columnBoxes.push(box);
      }
      for (let index = 1; index < columnBoxes.length; index += 1) {
        const previous = columnBoxes[index - 1];
        const current = columnBoxes[index];
        if (previous === undefined || current === undefined) continue;
        const sameRow = Math.abs(current.y - previous.y) <= 2 && current.x >= previous.x + previous.width - 1;
        const nextRow = current.y >= previous.y + previous.height - 1;
        expect(sameRow || nextRow).toBe(true);
      }

      if (javaScriptEnabled) {
        for (const group of skillGroups) await expect(filters.getByRole("button", { name: group.name })).toBeVisible();
        return;
      }
      const groups = section.getByRole("region", { name: "Skill groups" });
      await expect(groups.getByRole("heading", { level: 4 })).toHaveText(skillGroups.map(({ name }) => name));
      for (const group of skillGroups) {
        const heading = page.getByRole("heading", { level: 4, name: group.name, exact: true });
        const entry = groups.getByRole("listitem").filter({ has: heading });
        await expect(entry.getByRole("listitem")).toHaveText([...group.items]);
      }

      const byProjectBox = await byProject.boundingBox();
      const groupsBox = await groups.boundingBox();
      if (byProjectBox === null || groupsBox === null) throw new Error("Missing section boxes");
      expect(groupsBox.y).toBeGreaterThanOrEqual(byProjectBox.y + byProjectBox.height - 1);
    });
  });
}

async function waitForSkillsHydration(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const button = document.querySelector("[data-skills-filters] button");
    return button !== null && Object.keys(button).some((key) => key.startsWith("__reactProps$"));
  });
}

async function expectTargetSize(button: Locator, label: string): Promise<void> {
  const box = await button.boundingBox();
  if (box === null) throw new Error(`Missing box for button ${label}`);
  expect(box.width, `${label} width >= 44 px`).toBeGreaterThanOrEqual(44);
  expect(box.height, `${label} height >= 44 px`).toBeGreaterThanOrEqual(44);
}

const interactiveViewports: readonly {
  readonly width: number;
  readonly height: number;
  readonly tag: string[];
  readonly largeText?: boolean;
}[] = [
  { width: 1440, height: 900, tag: [] },
  { width: 320, height: 640, tag: [], largeText: true },
  { width: 991, height: 1024, tag: [] },
  { width: 390, height: 844, tag: ["@phone"] },
];

for (const viewport of interactiveViewports) {
  test.describe(`Skills interactive filters at ${viewport.width}x${viewport.height}`, { tag: viewport.tag }, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    test("filters by project and by stack with >= 44 px buttons, keyboard support, and polite status announcements", async ({
      page,
    }) => {
      await page.goto("/#skills");
      await waitForSkillsHydration(page);

      const section = page.getByRole("region", { name: "Skills", exact: true });
      const byProject = section.getByRole("region", { name: "Tools by project" });
      const filters = byProject.locator("[data-skills-filters]");
      const status = filters.getByRole("status");

      const allButton = filters.getByRole("button", { name: "Show all", exact: true });
      await expect(allButton).toHaveAttribute("aria-pressed", "true");
      await expect(status).toHaveText(`Showing all ${projects.length} projects`);
      await expectTargetSize(allButton, "All");

      const stackGroup = filters.getByRole("group", { name: "By stack" });
      await expect(stackGroup.getByRole("button")).toHaveCount(skillGroups.length);
      const professional = stackGroup.getByRole("button", { name: "Professional skills" });
      await expectTargetSize(professional, "Professional skills");
      if (viewport.largeText) await page.addStyleTag({ content: "html { font-size: 200% }" });
      const layoutPositions = () =>
        page.locator("#skills [role=group] button, #background, #contact, footer").evaluateAll((elements) =>
          elements.map((element) => {
            const { top, left } = element.getBoundingClientRect();
            return [Math.round(top + scrollY), Math.round(left + scrollX)];
          }),
        );
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      const positions = await layoutPositions();
      await professional.click();
      await expect(status).toHaveText("Professional skills · 5 skills");
      await expect(byProject.getByRole("list", { name: "Professional skills" }).getByRole("listitem")).toHaveCount(5);
      await expect(byProject.getByRole("link")).toHaveCount(0);
      expect(await layoutPositions()).toEqual(positions);
      await professional.press("Space");
      await expect(allButton).toHaveAttribute("aria-pressed", "true");
      const selector = filters.getByRole("combobox", { name: "By project" });
      await expectTargetSize(selector, "Project selector");
      for (const project of projects) {
        await selector.selectOption(project.slug);
        await expect(selector).toHaveValue(project.slug);
        expect(await layoutPositions()).toEqual(positions);
        await expect(allButton).toHaveAttribute("aria-pressed", "false");

        await expect(byProject.getByRole("heading", { level: 4 })).toHaveText([project.title]);
        const heading = page.getByRole("heading", { level: 4, name: project.title, exact: true });
        const column = byProject.getByRole("listitem").filter({ has: heading });
        await expect(column.getByRole("listitem")).toHaveText([...project.stack]);
        const count = project.stack.length;
        await expect(status).toHaveText(`Showing ${count} ${count === 1 ? "tool" : "tools"} used in ${project.title}`);
      }

      for (const groupName of expectedStackFilters) {
        const button = stackGroup.getByRole("button", { name: groupName });
        await expectTargetSize(button, groupName);
        await button.focus();
        await page.keyboard.press("Enter");
        await expect(button).toHaveAttribute("aria-pressed", "true");
        await expect(selector).toHaveValue("");
        await expect(button).toBeFocused();
        expect(await layoutPositions()).toEqual(positions);

        const group = skillGroups.find(({ name }) => name === groupName);
        if (!group) throw new Error(`Missing skill group ${groupName}`);
        const tags = byProject.getByRole("list", { name: groupName, exact: true });
        await expect(tags.getByRole("listitem")).toHaveText([...group.items]);
        const tagBox = await boxOf(tags, "selected skill tags");
        const projectBox = await boxOf(byProject.getByRole("link").first(), "first matching project");
        expect(tagBox.y + tagBox.height).toBeLessThan(projectBox.y);

        const expectedColumns = knownGroupResults[groupName];
        const titles = await byProject.getByRole("heading", { level: 4 }).allTextContents();
        expect(titles.filter((title) => knownTitles.has(title))).toEqual(expectedColumns.map(([title]) => title));
        expect(titles).toEqual(projects.map(({ title }) => title).filter((title) => titles.includes(title)));
        for (const [title, tools] of expectedColumns) {
          const heading = page.getByRole("heading", { level: 4, name: title, exact: true });
          const column = byProject.getByRole("listitem").filter({ has: heading });
          await expect(column.getByRole("listitem")).toHaveText([...tools]);
        }
        const count = titles.length;
        await expect(status).toHaveText(
          `Showing ${groupName} tools across ${count} ${count === 1 ? "project" : "projects"}`,
        );
      }

      await allButton.focus();
      await page.keyboard.press("Space");
      expect(await layoutPositions()).toEqual(positions);
      await expect(allButton).toHaveAttribute("aria-pressed", "true");
      await expect(byProject.getByRole("heading", { level: 4 })).toHaveText(projects.map(({ title }) => title));
      await expect(status).toHaveText(`Showing all ${projects.length} projects`);

      const root = page.locator("html");
      expect(await root.evaluate((el) => el.scrollWidth)).toBe(await root.evaluate((el) => el.clientWidth));
    });
  });
}

test.describe("Skills on phone with JavaScript off", { tag: "@phone" }, () => {
  test.use({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });

  test("hides filter controls and shows all projects and skill groups cleanly", async ({ page }) => {
    await page.goto("/#skills");
    const section = page.getByRole("region", { name: "Skills", exact: true });
    const byProject = section.getByRole("region", { name: "Tools by project" });
    await expect(byProject.locator("[data-skills-filters]")).toBeHidden();
    await expect(byProject.getByRole("button")).toHaveCount(0);
    await expect(byProject.getByRole("heading", { level: 4 })).toHaveText(projects.map(({ title }) => title));
    const root = page.locator("html");
    expect(await root.evaluate((el) => el.scrollWidth)).toBe(await root.evaluate((el) => el.clientWidth));
  });
});

async function boxOf(
  locator: Locator,
  label: string,
): Promise<{ x: number; y: number; width: number; height: number }> {
  const box = await locator.boundingBox();
  if (box === null) throw new Error(`Missing box for ${label}`);
  return box;
}

test.describe("Skills compact control bar and focused results at 1440x900", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("aligns reset and status and updates a stable board with short chip animations", async ({ page }) => {
    await page.goto("/#skills");
    await waitForSkillsHydration(page);
    const byProject = page.getByRole("region", { name: "Tools by project" });
    const filters = byProject.locator("[data-skills-filters]");
    const heading = byProject.getByRole("heading", { level: 3, name: "Tools by project" });
    const allButton = filters.getByRole("button", { name: "Show all", exact: true });
    const status = filters.getByRole("status");
    const grid = byProject.locator("ol").first();

    const headingBox = await boxOf(heading, "heading");
    const allBox = await boxOf(allButton, "All");
    const statusBox = await boxOf(status, "status");
    const centre = (box: { y: number; height: number }): number => box.y + box.height / 2;
    expect(Math.abs(centre(allBox) - centre(statusBox))).toBeLessThanOrEqual(4);
    expect(statusBox.x).toBeGreaterThan(allBox.x + allBox.width);
    const gridBox = await boxOf(grid, "grid");
    test.info().annotations.push({ type: "grid offset below heading", description: `${gridBox.y - headingBox.y} px` });
    expect(gridBox.y - headingBox.y).toBeLessThanOrEqual(200);

    await grid.evaluate((element) => {
      element.setAttribute("data-probe", "");
      element.addEventListener("animationstart", (event) => {
        if (event.target instanceof Element && event.target.matches("ul li"))
          element.setAttribute("data-chip-started", "");
      });
    });
    const web = filters.getByRole("button", { name: "Web development" });
    await web.click();
    await expect(web).toHaveAttribute("aria-pressed", "true");
    await expect(web).toHaveCSS("transform", "none");
    await expect(web).toHaveCSS("transition-duration", "0s");
    const selector = filters.getByRole("combobox");
    await selector.focus();
    await selector.selectOption("second-earth");
    await expect(selector).toBeFocused();
    await expect(web).toHaveAttribute("aria-pressed", "false");
    await expect(grid).toHaveAttribute("data-probe", "");
    await expect(grid).toHaveAttribute("data-chip-started", "");
    await expect(grid).toHaveAttribute("data-focused", "one");
    expect(
      await grid.evaluate((el) =>
        el
          .getAnimations({ subtree: true })
          .every(
            (a) =>
              a.effect instanceof KeyframeEffect &&
              a.effect.target?.matches("ul li") &&
              Number(a.effect.getTiming().duration) === 280 &&
              (a.effect.getTiming().delay ?? 0) <= 60,
          ),
      ),
    ).toBe(true);
    await expect(grid).toHaveCSS("opacity", "1");
  });

  test("rapid category changes leave only the final selection and its tools", async ({ page }) => {
    await page.goto("/#skills");
    await waitForSkillsHydration(page);
    const board = page.getByRole("region", { name: "Tools by project" });
    const categories = board.getByRole("group", { name: "By stack" });
    await categories.getByRole("button").evaluateAll((buttons) => {
      for (const label of ["Programming", "Professional skills", "Web development"]) {
        const button = buttons.find((item) => item.textContent?.includes(label));
        if (!(button instanceof HTMLButtonElement)) throw new Error(label);
        button.click();
      }
    });
    await expect(categories.getByRole("button", { pressed: true })).toHaveCount(1);
    const titles = await board.getByRole("link").allTextContents();
    await expect(board.getByRole("status")).toHaveText(
      `Showing Web development tools across ${titles.length} projects`,
    );
    expect(titles.filter((title) => knownTitles.has(title))).toEqual(
      knownGroupResults["Web development"].map(([title]) => title),
    );
  });

  test("fills the row with one or two matching projects in a focused width, with no empty tracks", async ({ page }) => {
    await page.goto("/#skills");
    await waitForSkillsHydration(page);
    const byProject = page.getByRole("region", { name: "Tools by project" });
    const filters = byProject.locator("[data-skills-filters]");
    const grid = byProject.locator("ol").first();
    const columns = grid.locator(":scope > li");
    const allGridWidth = (await boxOf(grid, "grid")).width;

    await filters.getByRole("combobox").selectOption("second-earth");
    await expect(columns).toHaveCount(1);
    const oneGrid = await boxOf(grid, "grid");
    const oneColumn = await boxOf(columns.first(), "column");
    expect(Math.abs(oneColumn.width - oneGrid.width)).toBeLessThanOrEqual(1);
    expect(oneGrid.width).toBeGreaterThanOrEqual(600);
    expect(oneGrid.width).toBe(allGridWidth);
    await filters.getByRole("button", { name: "AI and machine learning" }).click();
    expect(await columns.count()).toBeGreaterThanOrEqual(2);
    const first = await boxOf(columns.first(), "first row");
    const second = await boxOf(columns.nth(1), "second row");
    expect(second.y).toBeGreaterThanOrEqual(first.y + first.height - 1);
    expect(Math.abs(first.width - second.width)).toBeLessThanOrEqual(1);
    await filters.getByRole("button", { name: "Show all", exact: true }).click();
    await expect(columns).toHaveCount(projects.length);
    await expect(grid).not.toHaveAttribute("data-focused");
  });

  test("a project column heading opens that project's page", async ({ page }) => {
    const [project] = projects;
    await stubDemoVideo(page);
    await page.goto("/#skills");
    await page
      .getByRole("region", { name: "Tools by project" })
      .getByRole("link", { name: project.title, exact: true })
      .click();
    await expect(page).toHaveURL(`/projects/${project.slug}/`);
  });
});

test.describe("Skills with reduced motion", () => {
  test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });

  test("filters with no animations or transitions", async ({ page }) => {
    await page.goto("/#skills");
    await waitForSkillsHydration(page);
    const byProject = page.getByRole("region", { name: "Tools by project" });
    const button = byProject.getByRole("button", { name: "Data and databases" });
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    const motion = await byProject.evaluate((region) => ({
      animations: region.getAnimations({ subtree: true }).length,
      transitions: Array.from(region.querySelectorAll("*")).filter((element) =>
        getComputedStyle(element)
          .transitionDuration.split(",")
          .some((duration) => Number.parseFloat(duration) > 0),
      ).length,
    }));
    expect(motion).toEqual({ animations: 0, transitions: 0 });
  });
});
