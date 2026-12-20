import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { chapterCopy, projects, slug } from "../../content";
import { ProjectChapter } from "./ProjectChapter";

afterEach(cleanup);

const extraProject = {
  ...projects[0],
  slug: slug("extra-project"),
  title: "One more project",
  demoEmbedUrl: projects.find((project) => project.demoEmbedUrl)?.demoEmbedUrl,
};

test.each([...projects, extraProject])(
  "$title has a question, a result, every stage and only available actions",
  (project) => {
    render(<ProjectChapter project={project} index={projects.length} />);
    const article = screen.getByRole("article", { name: project.title });
    expect(article.id).toBe(project.slug);
    const chapter = within(article);
    expect(chapter.getByText(project.cardQuestion)).toBeTruthy();
    expect(chapter.getByText(project.outcome.label)).toBeTruthy();
    expect(chapter.getByRole("img", { name: project.image.alt }).getAttribute("src")).toBe(project.image.src);
    const steps = chapter.getAllByRole("listitem");
    expect(steps.map((step) => step.querySelector("strong")?.textContent)).toEqual(project.stages.map((s) => s.label));
    project.stages.forEach((stage, index) =>
      expect(steps[index]?.textContent).toContain(stage.meta ?? stage.detail ?? ""),
    );
    const actions = article.querySelectorAll("[data-actions] > *");
    expect(Array.from(actions, (action) => action.textContent)).toEqual([
      chapterCopy.details,
      project.repo.visibility === "public" ? chapterCopy.repository : "Private repository",
      ...(project.demoEmbedUrl ? [chapterCopy.demo] : []),
    ]);
    const demoHref = `/projects/${project.slug}/#demonstration`;
    expect(chapter.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      `/projects/${project.slug}/`,
      ...(project.repo.visibility === "public" ? [project.repo.url] : []),
      ...(project.demoEmbedUrl ? [demoHref] : []),
    ]);
    if (project.demoEmbedUrl) {
      const demo = chapter.getByRole("link", { name: `View demonstration video for ${project.title}` });
      expect(demo.getAttribute("href")).toBe(demoHref);
      expect(demo.hasAttribute("target")).toBe(false);
      expect(demo.hasAttribute("rel")).toBe(false);
      expect(demo.lastElementChild?.getAttribute("data-link-arrow")).toBe("forward");
    }
  },
);
