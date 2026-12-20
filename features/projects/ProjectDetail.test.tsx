import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import { projects } from "../../content";
import { formatFactValue } from "../../ui";
import { ProjectDetail, teamSizeLabel } from "./ProjectDetail";

afterEach(cleanup);

describe("ProjectDetail", () => {
  test.each(projects)("$title's Back to projects links start with a back arrow", (project) => {
    render(<ProjectDetail project={project} />);
    const backLinks = screen.getAllByRole("link", { name: "Back to projects" });
    expect(backLinks).toHaveLength(2);
    for (const link of backLinks) {
      expect(link.firstElementChild?.getAttribute("data-link-arrow")).toBe("back");
      expect(link.textContent).toBe("Back to projects");
    }
  });

  test.each(projects)("$title opens and closes with only Back to projects and the repository", (project) => {
    const { container } = render(<ProjectDetail project={project} />);
    const rows = container.querySelectorAll("[data-project-actions]");
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      expect(Array.from(row.children, (child) => child.textContent)).toEqual([
        "Back to projects",
        project.repo.visibility === "public" ? "View repository on GitHub" : "Private repository",
      ]);
    }
  });

  test.each(projects)("$title embeds a demonstration only when it has a video", (project) => {
    const { container } = render(<ProjectDetail project={project} />);
    if (!project.demoEmbedUrl) {
      expect(container.querySelector("#demonstration, iframe")).toBeNull();
      return;
    }
    const section = screen.getByRole("region", { name: "Demonstration" });
    expect(section.id).toBe("demonstration");
    expect(container.querySelectorAll("iframe")).toHaveLength(1);
    const player = within(section).getByTitle(`${project.title} demonstration video`);
    expect(player.tagName).toBe("IFRAME");
    expect(player.getAttribute("src")).toBe(project.demoEmbedUrl);
    expect(player.getAttribute("loading")).toBe("lazy");
    expect(player.getAttribute("referrerpolicy")).toBe("strict-origin-when-cross-origin");
    expect(player.getAttribute("allow")).toBe(
      "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share",
    );
    expect(player.hasAttribute("allowfullscreen")).toBe(true);
  });

  test.each(projects)("$title renders all sourced sections in required order", (project) => {
    render(<ProjectDetail project={project} />);

    const article = screen.getByRole("article", { name: project.title });
    const h1 = within(article).getByRole("heading", { level: 1, name: project.title });
    expect(h1.getAttribute("tabindex")).toBe("-1");

    const backLinks = within(article).getAllByRole("link", { name: /Back to projects/i });
    expect(backLinks).toHaveLength(2);
    for (const link of backLinks) {
      expect(link.getAttribute("href")).toBe(`/#${project.slug}`);
    }

    const expectedH2 = [
      "The problem",
      "What it solved",
      ...(project.demoEmbedUrl ? ["Demonstration"] : []),
      "Results in numbers",
      "What I built",
      ...(project.limitations !== undefined ? ["Known limitations"] : []),
    ];
    expect(
      within(article)
        .getAllByRole("heading", { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual(expectedH2);

    expect(
      within(article)
        .getAllByRole("heading", { level: 3, hidden: true })
        .map((heading) => heading.textContent),
    ).toEqual(project.stages.map((stage) => stage.label));

    const text = (article.textContent ?? "").replaceAll(/\s+/gu, " ");
    const pieces = [
      project.title,
      project.team.role,
      ...[teamSizeLabel(project.team)].filter((label) => label !== undefined),
      String(project.year),
      project.category,
      "The problem",
      project.problem,
      "What it solved",
      project.solved,
      ...(project.demoEmbedUrl ? ["Demonstration"] : []),
      "Results in numbers",
      ...project.facts.map(({ value, label }) => `${formatFactValue(value)} ${label}`),
      "What I built",
      project.ownership,
      ...project.stack,
      "How it works",
      ...project.stages.flatMap((stage) => [stage.label, ...(stage.meta ? [stage.meta] : []), stage.step]),
      project.figureCaption,
      ...(project.limitations !== undefined ? ["Known limitations", ...project.limitations] : []),
    ];
    let offset = 0;
    for (const piece of pieces) {
      const at = text.indexOf(piece, offset);
      expect({ piece, inOrder: at >= offset }).toEqual({ piece, inOrder: true });
      offset = at + piece.length;
    }

    const meta = article.querySelector("[data-project-meta]");
    const metaItems = Array.from(meta?.children ?? []).map((item) => item.textContent);
    expect(metaItems.filter((item) => item === "Solo").length).toBeLessThanOrEqual(1);

    const walkthrough = article.querySelector("details");
    expect(walkthrough?.open).toBe(false);
    expect(walkthrough?.querySelector("summary")?.textContent).toBe("How it works");
    expect(within(article).getByRole("list", { name: "Tech stack" }).children).toHaveLength(project.stack.length);
    expect(article.querySelector("[data-project-facts] ul")?.children).toHaveLength(project.facts.length);
    expect(within(article).queryByRole("heading", { name: "How it was built" })).toBeNull();
    expect(within(article).queryByRole("heading", { name: "What it does" })).toBeNull();

    if (project.repo.visibility === "public") {
      const repoLinks = within(article).getAllByRole("link", {
        name: `View repository on GitHub for ${project.title} (opens in a new tab)`,
      });
      expect(repoLinks).toHaveLength(2);
      for (const link of repoLinks) {
        expect(link.getAttribute("href")).toBe(project.repo.url);
        expect(link.getAttribute("target")).toBe("_blank");
        expect(link.getAttribute("rel")).toBe("noopener");
      }
      for (const { value, label, source } of project.facts) {
        expect(
          within(article)
            .getByRole("link", { name: `${formatFactValue(value)} ${label}` })
            .getAttribute("href"),
        ).toBe(source);
      }
    } else {
      expect(within(article).getAllByText("Private repository")).toHaveLength(2);
      expect(within(article).getAllByRole("link")).toHaveLength(2);
      expect(article.innerHTML).not.toContain(project.repo.url);
      for (const { source } of project.facts) expect(article.innerHTML).not.toContain(source);
    }
  });

  test.each(projects)("$title keeps its headline number in the sourced results", (project) => {
    render(<ProjectDetail project={project} />);
    const results = screen.getByRole("region", { name: "Results in numbers" });
    const text = results.textContent;
    for (const step of project.outcomeSequence ?? [project.outcome]) {
      expect(text).toContain(formatFactValue(step.value));
    }
    expect(within(results).getAllByRole("listitem")).toHaveLength(project.facts.length);
  });

  test.each([
    { role: "Solo analyst and developer", size: 1, expected: undefined },
    { role: "SOLO builder", size: 1, expected: undefined },
    { role: "Analyst and developer", size: 1, expected: "Solo" },
    { role: "Solomon Islands liaison", size: 1, expected: "Solo" },
    { role: "Backend developer", size: 5, expected: "Team of 5" },
    { role: "Solo lead", size: 2, expected: "Team of 2" },
  ])("teamSizeLabel($role, $size) is $expected", ({ role, size, expected }) => {
    expect(teamSizeLabel({ role, size })).toBe(expected);
  });

  test.each([
    { role: "Solo analyst and developer", size: 1, items: ["Solo analyst and developer"] },
    { role: "Analyst and developer", size: 1, items: ["Analyst and developer", "Solo"] },
    { role: "Backend developer", size: 3, items: ["Backend developer", "Team of 3"] },
  ])("the hero metadata for $role at size $size reads without a repeated Solo", ({ role, size, items }) => {
    const project = { ...projects[0], team: { role, size } };
    render(<ProjectDetail project={project} />);
    const meta = screen.getByRole("article").querySelector("[data-project-meta]");
    expect(Array.from(meta?.children ?? []).map((item) => item.textContent)).toEqual([
      ...items,
      String(project.year),
      project.category,
    ]);
  });
});
