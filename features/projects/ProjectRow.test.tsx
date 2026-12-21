import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { privateRepositoryNote, projects } from "../../content";
import { ProjectLink, projectLinkAttribute } from "../../shell";
import { ProjectRow } from "./ProjectRow";

const slides = projects.map((project) => ({
  slug: project.slug,
  title: project.title,
  face: <span>{project.cardQuestion}</span>,
  note: privateRepositoryNote(project),
}));

beforeEach(() => {
  history.replaceState(null, "");
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe = () => undefined;
      disconnect = () => undefined;
    },
  );
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("reduce"), media: query }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function announced(): string {
  return document.querySelector("[aria-live]")?.textContent ?? "";
}

function cardLink(index: number): HTMLAnchorElement {
  const link = document.querySelectorAll<HTMLAnchorElement>("[data-slide] a")[index];
  if (link === undefined) throw new Error(`Missing card ${index}`);
  return link;
}

test("the row links each card to its project page and shows only the middle card to assistive technology", () => {
  render(<ProjectRow slides={slides} linkAttribute={projectLinkAttribute} />);
  const row = screen.getByRole("list", { name: "Project highlights" });
  expect(row.getAttribute("aria-roledescription")).toBe("carousel");
  const items = Array.from(row.children);
  expect(items.map((item) => item.getAttribute("aria-label"))).toEqual(
    projects.map(({ title }, index) => `${index + 1} of ${projects.length}: ${title}`),
  );
  expect(items.map((item) => item.querySelector("a")?.getAttribute("href"))).toEqual(
    projects.map(({ slug }) => `/projects/${slug}/`),
  );
  expect(document.querySelector("[data-project-row]")?.hasAttribute("data-ready")).toBe(true);
  expect(announced()).toBe(`${projects[0].title}, project 1 of ${projects.length}`);
  expect(items.map((item) => item.hasAttribute("inert"))).toEqual([false, true, true, true, true]);
  expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual(["Previous", "Next"]);
  expect(document.body.textContent).not.toMatch(/[←→↑↓↗]/u);
});

test("Previous and Next hop one project at a time and loop both ways", () => {
  render(<ProjectRow slides={slides} linkAttribute={projectLinkAttribute} />);
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(announced()).toBe(`${projects[1]?.title}, project 2 of ${projects.length}`);
  expect(history.state).toMatchObject({ project: projects[1]?.slug });
  fireEvent.click(screen.getByRole("button", { name: "Previous" }));
  fireEvent.click(screen.getByRole("button", { name: "Previous" }));
  expect(announced()).toBe(`${projects.at(-1)?.title}, project ${projects.length} of ${projects.length}`);
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(announced()).toBe(`${projects[0].title}, project 1 of ${projects.length}`);
});

test("arrow keys hop while focus is in the row", () => {
  render(<ProjectRow slides={slides} linkAttribute={projectLinkAttribute} />);
  cardLink(0).focus();
  fireEvent.keyDown(cardLink(0), { key: "ArrowRight" });
  expect(announced()).toContain("project 2 of");
  fireEvent.keyDown(cardLink(1), { key: "ArrowLeft" });
  expect(announced()).toContain("project 1 of");
});

test("keyboard focus moves on to the new current card after a hop, and stays on a button that made one", () => {
  render(<ProjectRow slides={slides} linkAttribute={projectLinkAttribute} />);
  cardLink(0).focus();
  fireEvent.keyDown(cardLink(0), { key: "ArrowRight" });
  expect(document.activeElement).toBe(cardLink(1));
  const next = screen.getByRole("button", { name: "Next" });
  next.focus();
  fireEvent.click(next);
  expect(document.activeElement).toBe(next);
});

test("clicking a side card brings it to the middle instead of opening it; the middle card opens its page", () => {
  render(<ProjectRow slides={slides} linkAttribute={projectLinkAttribute} />);
  const row = screen.getByRole("list", { name: "Project highlights" });
  Array.from(row.children).forEach((item, index) => {
    const left = index * 100;
    item.getBoundingClientRect = () => new DOMRect(left, 0, 90, 200);
  });
  const onFourth = { clientX: 345, clientY: 50 };
  expect(fireEvent.click(row, onFourth)).toBe(false);
  expect(announced()).toBe(`${projects[3]?.title}, project 4 of ${projects.length}`);
  expect(fireEvent.click(cardLink(3), onFourth)).toBe(true);
});

test("a link elsewhere on the page that names a project opens the row at that project", () => {
  render(
    <>
      <ProjectLink slug={projects[2]?.slug ?? ""}>Open the capstone</ProjectLink>
      <ProjectRow slides={slides} linkAttribute={projectLinkAttribute} />
    </>,
  );
  fireEvent.click(screen.getByRole("link", { name: "Open the capstone" }));
  expect(announced()).toBe(`${projects[2]?.title}, project 3 of ${projects.length}`);
});

test("the row reopens at the project it last showed", () => {
  history.replaceState({ project: projects[4]?.slug }, "");
  render(<ProjectRow slides={slides} linkAttribute={projectLinkAttribute} />);
  expect(announced()).toContain(`project 5 of ${projects.length}`);
});

test("a private repository's note describes that project's card", () => {
  const index = 1;
  const withNote = slides.map((slide, i) => ({
    ...slide,
    note: i === index ? `${slide.title}’s repository is private.` : undefined,
  }));
  render(<ProjectRow slides={withNote} linkAttribute={projectLinkAttribute} />);
  const link = cardLink(index);
  const noteId = link.getAttribute("aria-describedby");
  expect(noteId).not.toBeNull();
  expect(document.getElementById(noteId ?? "")?.textContent).toBe(`${projects[index]?.title}’s repository is private.`);
  const notes = document.querySelectorAll("[data-note-for]");
  expect(notes).toHaveLength(1);
  expect(within(screen.getByRole("list", { name: "Project highlights" })).queryByText(/private/u)).toBeNull();
});
