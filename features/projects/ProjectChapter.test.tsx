import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { projects, slug } from "../../content";
import { ProjectChapter } from "./ProjectChapter";

afterEach(cleanup);

test.each([...projects, { ...projects[0], slug: slug("extra-project"), title: "One more project" }])(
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
    const links = chapter.getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      `/projects/${project.slug}/`,
      ...(project.repo.visibility === "public" ? [project.repo.url] : []),
    ]);
    if (project.repo.visibility === "private") expect(chapter.getByText("Private repository")).toBeTruthy();
  },
);
