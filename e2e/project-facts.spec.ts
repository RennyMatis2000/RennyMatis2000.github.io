import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { projects, type Project } from "../content";
import { expectChapterActions } from "./project-actions";

async function walkFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map((entry) => {
      const path = join(dir, entry.name);
      return entry.isDirectory() ? walkFiles(path) : [path.split("\\").join("/")];
    }),
  );
  return nested.flat();
}

function fixedOrder(project: Project): string[] {
  return [
    project.team.role,
    project.title,
    project.cardQuestion,
    project.outcome.label,
    ...project.stages.map((stage) => stage.label),
    "Read project details",
    project.repo.visibility === "public" ? "GitHub" : "Private repository",
    ...(project.demoEmbedUrl ? ["View demonstration"] : []),
  ];
}

function detailsLinkName(project: Project): string {
  return `Read project details for ${project.title}`;
}

function repoLinkName(project: Project): string {
  return `View repository on GitHub for ${project.title} (opens in a new tab)`;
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

async function expectCardActions(article: Locator, project: Project): Promise<void> {
  const detailsLink = article.getByRole("link", { name: detailsLinkName(project), exact: true });
  await expect(detailsLink).toHaveAttribute("href", `/projects/${project.slug}/`);
  await expectChapterActions(article, project);
  for (const link of await article.getByRole("link").all()) {
    const box = await link.boundingBox();
    expect(box?.width, `${project.title} action width`).toBeGreaterThanOrEqual(44);
    expect(box?.height, `${project.title} action height`).toBeGreaterThanOrEqual(52);
    await expect(link.locator("[data-link-arrow]")).toHaveAttribute("aria-hidden", "true");
  }

  if (project.repo.visibility === "private") {
    await expect(article.getByRole("link", { name: repoLinkName(project) })).toHaveCount(0);
    await expect(article.getByText("Private repository", { exact: true })).toBeVisible();
    return;
  }
  const code = article.getByRole("link", { name: repoLinkName(project), exact: true });
  await expect(code).toHaveAttribute("href", project.repo.url);
  await expect(code).toHaveAttribute("target", "_blank");
  await expect(code).toHaveAttribute("rel", "noopener");
}

async function waitForHydration(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const link = document.querySelector("nav a");
    return link !== null && Object.keys(link).some((key) => key.startsWith("__reactProps$"));
  });
}

const viewports = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];

for (const viewport of viewports) {
  for (const javaScriptEnabled of [true, false]) {
    const tag = viewport.width === 390 ? "@phone" : [];
    const title = `${viewport.width}x${viewport.height} with JavaScript ${javaScriptEnabled ? "on" : "off"}`;
    test.describe(title, { tag }, () => {
      test.use({ javaScriptEnabled, viewport });

      test("every project chapter shows the same parts in the fixed order with details and repository links", async ({
        page,
      }) => {
        await page.goto("/");
        await expect(page.getByRole("heading", { level: 2, name: "Projects" })).toBeVisible();

        const articles = page.getByRole("article");
        await expect(articles).toHaveCount(projects.length);
        if (javaScriptEnabled) await waitForHydration(page);

        for (const [index, project] of projects.entries()) {
          const article = articles.nth(index);
          await expect(article).toHaveAttribute("id", project.slug);
          await expect(article).toHaveAccessibleName(project.title);
          const heading = article.getByRole("heading", { level: 3 });
          await expect(heading).toHaveText(project.title);
          await expect(heading).toHaveAttribute("tabindex", "-1");
          await expectInOrder(article, fixedOrder(project));
          const image = article.getByRole("img", { name: project.image.alt, exact: true });
          await expect(image).toHaveAttribute("src", project.image.src);
          await expect(article.locator("figcaption strong")).toHaveText(project.outcome.value.toLocaleString("en-AU"));
          await expect(article.locator("[data-step] strong")).toHaveText(project.stages.map((stage) => stage.label));
          await expect(article.getByRole("heading")).toHaveCount(1);
          await expect(article.locator(`a[href="/projects/${project.slug}/"]`)).toHaveCount(1);
          await article.scrollIntoViewIfNeeded();
          if (javaScriptEnabled) await expect(article).toHaveCSS("transform", "none");
          await expectCardActions(article, project);
        }
      });
    });
  }
}

test("built HTML, RSC payloads, project detail exports, and client JS chunks contain no private project URLs", async () => {
  const privateProjects = projects.filter((project) => project.repo.visibility === "private");
  const bubble = projects.find((project) => project.slug === "breakout-bubble");
  expect(bubble?.repo.visibility).toBe("public");
  expect(bubble?.repo.url).toBe("https://github.com/RennyMatis2000/Breakout-Bubble");

  const secretUrls = privateProjects.flatMap((project) => [
    project.repo.url,
    project.outcome.source,
    ...project.facts.map((fact) => fact.source),
  ]);

  const builtFiles = await walkFiles("out");
  const targets = builtFiles.filter(
    (file) =>
      file === "out/index.html" ||
      file === "out/index.txt" ||
      /^out\/__next\.[^/]+\.txt$/u.test(file) ||
      file.startsWith("out/projects/") ||
      (file.startsWith("out/_next/static/chunks/") && file.endsWith(".js")),
  );
  expect(targets).toContain("out/index.html");
  expect(targets).toContain("out/index.txt");
  expect(targets.some((file) => file.startsWith("out/projects/"))).toBe(true);
  expect(targets.some((file) => file.startsWith("out/_next/static/chunks/") && file.endsWith(".js"))).toBe(true);

  for (const file of targets) {
    const contents = await readFile(file, "utf8");
    expect(
      contents.match(/github\.com\/RennyMatis2000\/Breakout-Bubble-(?:dev|public)\b/iu)?.[0],
      file,
    ).toBeUndefined();
    for (const secret of secretUrls) {
      expect(contents, `${file} leaked private URL ${secret}`).not.toContain(secret);
    }
  }
});
