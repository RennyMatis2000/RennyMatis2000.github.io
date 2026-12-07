import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import { projects, type Project } from "../../content";
import { ProjectCard } from "./ProjectCard";

afterEach(cleanup);

function renderCard(project: Project): HTMLElement {
  render(<ProjectCard project={project} media={<span role="img" aria-label={project.image.alt} />} />);
  return screen.getByRole("article", { name: project.title });
}

function withVisibility(project: Project, visibility: Project["repo"]["visibility"]): Project {
  return { ...project, repo: { ...project.repo, visibility } };
}

test.each(projects)("$title shows its story before its contributions, numbers and stack", (project) => {
  const card = renderCard(project);
  const text = (card.textContent ?? "").replaceAll(/\s+/gu, " ");
  const pieces = [
    project.sector,
    project.category,
    `Team of ${project.team.size}`,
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
  let offset = 0;
  for (const piece of pieces) {
    const at = text.indexOf(piece, offset);
    expect({ piece, at: at >= offset }).toEqual({ piece, at: true });
    offset = at + piece.length;
  }

  const image = within(card).getByRole("img", { name: project.image.alt });
  const heading = within(card).getByRole("heading", { level: 2, name: project.title });
  expect(heading.compareDocumentPosition(image) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

describe("whichever visibility a project's repository has", () => {
  test.each(projects.map((project) => withVisibility(project, "public")))(
    "a public $title links each number to its source and opens its code in a new tab",
    (project) => {
      const card = renderCard(project);
      for (const { value, label, source } of project.facts) {
        expect(
          within(card)
            .getByRole("link", { name: `${value} ${label}` })
            .getAttribute("href"),
        ).toBe(source);
      }
      const code = within(card).getByRole("link", {
        name: `View code on GitHub for ${project.title} (opens in a new tab)`,
      });
      expect(code.getAttribute("href")).toBe(project.repo.url);
      expect(code.getAttribute("target")).toBe("_blank");
      expect(code.getAttribute("rel")).toBe("noopener");
      expect(within(card).getAllByRole("link")).toHaveLength(project.facts.length + 1);
      expect(within(card).queryByText("Private repository")).toBeNull();
    },
  );

  test.each(projects.map((project) => withVisibility(project, "private")))(
    "a private $title names its repository and shows its numbers without a link",
    (project) => {
      const card = renderCard(project);
      expect(within(card).queryAllByRole("link")).toEqual([]);
      const label = within(card).getByText("Private repository");
      expect(label.tagName).toBe("P");
      expect(label.closest("a, button, [role]")).toBeNull();
      for (const { value, label: factLabel } of project.facts) {
        expect(within(card).getByText(factLabel, { exact: false }).textContent).toBe(`${value} ${factLabel}`);
      }
      expect(card.innerHTML).not.toContain(project.repo.url);
      for (const { source } of project.facts) expect(card.innerHTML).not.toContain(source);
    },
  );
});
