import { expect, test, type Locator, type Page } from "@playwright/test";
import { projects, type Project } from "../content";

function fixedOrder(project: Project): string[] {
  return [
    project.sector,
    project.category,
    String(project.year),
    `Team of ${project.team.size}`,
    project.team.role,
    project.title,
    project.problem,
    project.purpose,
    "My contributions",
    ...project.built,
    "In numbers",
    ...project.facts.map(({ value, label }) => `${value} ${label}`),
    "Tech stack",
    ...project.stack,
    project.repo.visibility === "public" ? "View code on GitHub" : "Private repository",
  ];
}

function codeLinkName(project: Project): string {
  return `View code on GitHub for ${project.title} (opens in a new tab)`;
}

async function expectInOrder(article: Locator, pieces: readonly string[]): Promise<void> {
  const shown = ((await article.textContent()) ?? "").replaceAll(/\s+/g, " ");
  let offset = 0;
  for (const piece of pieces) {
    const at = shown.indexOf(piece, offset);
    expect({ piece, inOrder: at >= offset }).toEqual({ piece, inOrder: true });
    offset = at + piece.length;
  }
}

async function expectEvidenceTargets(article: Locator, project: Project): Promise<void> {
  if (project.repo.visibility === "private") {
    await expect(article.getByRole("link")).toHaveCount(0);
    await expect(article.getByText("Private repository", { exact: true })).toBeVisible();
    for (const { value, label } of project.facts) {
      await expect(article.getByText(`${value} ${label}`, { exact: true })).toBeVisible();
    }
    return;
  }
  for (const { name, href } of [
    ...project.facts.map(({ value, label, source }) => ({ name: `${value} ${label}`, href: source })),
    { name: codeLinkName(project), href: project.repo.url },
  ]) {
    const link = article.getByRole("link", { name, exact: true });
    await expect(link).toHaveAttribute("href", href);
    const box = await link.boundingBox();
    expect(box?.width, `${name} target width`).toBeGreaterThanOrEqual(44);
    expect(box?.height, `${name} target height`).toBeGreaterThanOrEqual(44);
  }
  const code = article.getByRole("link", { name: codeLinkName(project), exact: true });
  await expect(code).toHaveAttribute("target", "_blank");
  await expect(code).toHaveAttribute("rel", "noopener");
}

async function waitForHydration(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const link = document.querySelector("nav a");
    return link !== null && Object.keys(link).some((key) => key.startsWith("__reactProps$"));
  });
}

for (const javaScriptEnabled of [true, false]) {
  test.describe(`with JavaScript ${javaScriptEnabled ? "on" : "off"}`, () => {
    test.use({
      javaScriptEnabled,
      viewport: javaScriptEnabled ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    });

    test("every project card shows its story, its screenshot and its full facts in the fixed order", async ({
      page,
    }) => {
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1, name: "Projects" })).toBeVisible();

      const articles = page.getByRole("article");
      await expect(articles).toHaveCount(projects.length);
      if (javaScriptEnabled) await waitForHydration(page);

      for (const [index, project] of projects.entries()) {
        const article = articles.nth(index);
        await expect(article).toHaveAccessibleName(project.title);
        await expect(article.getByRole("heading", { level: 2 })).toHaveText(project.title);
        await expectInOrder(article, fixedOrder(project));
        const image = article.getByRole("img", { name: project.image.alt, exact: true });
        await expect(image).toHaveAttribute("src", project.image.src);
        await expect(article.getByRole("link")).toHaveCount(
          project.repo.visibility === "public" ? project.facts.length + 1 : 0,
        );
        await expect(page.locator(`a[href="/projects/${project.slug}/"]`)).toHaveCount(0);
        await article.scrollIntoViewIfNeeded();
        if (javaScriptEnabled) await expect(article).toHaveCSS("transform", "none");
        await expectEvidenceTargets(article, project);
      }
    });
  });
}

test.describe("staged desktop", () => {
  test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });

  test("all project evidence links have full-size targets in the staged layout", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const root = page.locator("html");
    await expect(root).toHaveAttribute("data-layout", "staged");
    for (const project of projects) {
      await page.getByRole("navigation", { name: "Projects" }).getByRole("link", { name: project.title }).click();
      const article = page.getByRole("article", { name: project.title });
      await expect(article).toBeInViewport();
      await expectEvidenceTargets(article, project);
      await expect(root).toHaveAttribute("data-layout", "staged");
    }
  });
});
