import { expect, type Locator } from "@playwright/test";
import { chapterCopy, type Project } from "../content";

export const actionWidths = [
  { width: 1440, height: 900, tag: [] },
  { width: 390, height: 844, tag: ["@phone"] },
  { width: 320, height: 720, tag: ["@phone"] },
];

export async function expectChapterActions(article: Locator, project: Project) {
  const row = article.locator("[data-actions]");
  await expect(row.locator(":scope > *")).toHaveText([
    chapterCopy.details,
    project.repo.visibility === "public" ? chapterCopy.repository : "Private repository",
    ...(project.demoEmbedUrl ? [chapterCopy.demo] : []),
  ]);
  const links = article.getByRole("link");
  expect(await links.evaluateAll((items) => items.map((item) => item.getAttribute("href")))).toEqual([
    `/projects/${project.slug}/`,
    ...(project.repo.visibility === "public" ? [project.repo.url] : []),
    ...(project.demoEmbedUrl ? [`/projects/${project.slug}/#demonstration`] : []),
  ]);
  if (!project.demoEmbedUrl) return;
  const link = row.getByRole("link", { name: `View demonstration video for ${project.title}`, exact: true });
  await expect(link).toBeVisible();
  await expect(link).not.toHaveAttribute("target");
  await expect(link).not.toHaveAttribute("rel");
  await expect(link.locator("[data-link-arrow]")).toHaveAttribute("data-link-arrow", "forward");
}

async function checkActionBounds(rows: Locator) {
  const failures = await rows.evaluateAll((elements) =>
    elements.flatMap((row) => {
      const frame = row.getBoundingClientRect();
      return Array.from(row.children).flatMap((action) => {
        const box = action.getBoundingClientRect();
        const previous = action.previousElementSibling?.getBoundingClientRect();
        const overlaps = previous && box.top < previous.bottom && box.left < previous.right;
        const outside = box.left < Math.max(0, frame.left) - 1 || box.right > Math.min(innerWidth, frame.right) + 1;
        return overlaps || outside || action.scrollWidth > action.clientWidth + 1 || box.width < 44 || box.height < 44
          ? [action.textContent]
          : [];
      });
    }),
  );
  expect(failures, "actions fit their row, do not overlap and keep a 44px target").toEqual([]);
}

export async function expectActionsFit(rows: Locator, width: number) {
  await checkActionBounds(rows);
  if (width <= 390) {
    const largeText = await rows.page().addStyleTag({ content: "html { font-size: 200% }" });
    await checkActionBounds(rows);
    await largeText.evaluate((style) => {
      style.parentNode?.removeChild(style);
    });
  }
}
