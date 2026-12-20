import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import {
  contactButtons,
  coverImage,
  introCredentialsCopy,
  profile,
  profileAvailability,
  projects,
  sections,
  slug,
  type Project,
} from "../../content";
import { formatFactValue } from "../../ui";
import { Intro } from "./Intro";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const projectsWithExtra: readonly Project[] = [
  ...projects,
  {
    ...projects[0],
    slug: slug("extra-fixture"),
    title: "Extra fixture project",
    outcome: { ...projects[0].outcome, value: 99, label: "extra fixture verified outcomes", coverLabel: undefined },
  },
];

test("the Intro shows the name as a focusable h1, the claim, availability, Explore my work and a decorative cover", () => {
  const { container } = render(<Intro />);
  const name = screen.getByRole("heading", { level: 1, name: profile.name });
  expect(name.getAttribute("tabindex")).toBe("-1");
  expect(screen.getAllByRole("heading")).toEqual([name]);
  expect(screen.getAllByRole("paragraph").map((line) => line.textContent)).toEqual([
    profile.claim,
    profileAvailability,
  ]);
  expect(container.querySelector("figure, [data-orbit], [data-intro-outcomes]")).toBeNull();

  const explore = screen.getByRole("link", { name: "Explore my work" });
  expect(explore.getAttribute("href")).toBe("#projects");
  expect(explore.textContent).toBe("Explore my work");
  expect(explore.querySelector("[data-link-arrow]")?.getAttribute("data-link-arrow")).toBe("down");

  const art = container.querySelector("[data-cover-art]");
  if (!(art instanceof HTMLElement)) throw new Error("Missing cover picture");
  const image = art.querySelector("img");
  expect(image?.getAttribute("alt")).toBe("");
  expect(image?.getAttribute("width")).toBe(String(coverImage.width));
  expect(image?.getAttribute("height")).toBe(String(coverImage.height));
  const sources = Array.from(art.querySelectorAll("source"), (source) => source.getAttribute("srcset"));
  expect(sources).toEqual([
    coverImage.band.map(({ src, width }) => `${src} ${width}w`).join(", "),
    coverImage.full.map(({ src, width }) => `${src} ${width}w`).join(", "),
  ]);
});

test("the cover strip lists every project's figure, short label, linked name, kind and year", () => {
  const { container } = render(<Intro />);
  const strip = screen.getByRole("list", { name: "Project figures" });
  const items = within(strip).getAllByRole("listitem");
  expect(items).toHaveLength(projects.length);
  for (const [index, project] of projects.entries()) {
    const item = items[index];
    if (item === undefined) throw new Error(`Missing strip item for ${project.slug}`);
    expect(item.textContent).toBe(
      formatFactValue(project.outcome.value) +
        (project.outcome.coverLabel ?? project.outcome.label) +
        project.title +
        `${project.category}, ${project.year}`,
    );
    const link = within(item).getByRole("link", { name: project.title });
    expect(link.getAttribute("href")).toBe("#projects");
    expect(link.getAttribute("data-show-project")).toBe(project.slug);
  }
  expect(items[0]?.textContent).toContain("NASA exoplanet records narrowed to 5 ready to observe");
  expect(container.textContent).not.toMatch(/[←→↑↓↗]/u);
});

test("the cover strip follows the project list it is given", () => {
  render(<Intro projectList={projectsWithExtra} />);
  const items = within(screen.getByRole("list", { name: "Project figures" })).getAllByRole("listitem");
  expect(items).toHaveLength(projectsWithExtra.length);
  expect(items.at(-1)?.textContent).toContain("99extra fixture verified outcomesExtra fixture project");
});

test("the Intro renders Email, LinkedIn, GitHub and Resume in order with uniform labels and external attributes", () => {
  const { container } = render(<Intro />);
  const actionList = container.querySelector("[data-intro-links]");
  if (actionList === null || !(actionList instanceof HTMLElement)) throw new Error("Missing Intro action list");
  expect(screen.getAllByRole("link")).toHaveLength(contactButtons.length + 3 + projects.length);

  const actionLinks = within(actionList).getAllByRole("link");
  expect(actionLinks.map((link) => link.textContent)).toEqual(["Email", "LinkedIn", "GitHub", "Resume"]);

  for (const { label, accessibleName, href, external } of contactButtons) {
    const link = within(actionList).getByRole("link", { name: accessibleName });
    expect(link.textContent).toBe(label);
    expect(link.getAttribute("href")).toBe(href);
    if (external) {
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.getAttribute("rel")).toBe("noopener");
    } else {
      expect(link.hasAttribute("target")).toBe(false);
      expect(link.hasAttribute("rel")).toBe(false);
    }
  }
});

test("the compact Degree and Stack footer links to #background and #skills without duplicating project counts", () => {
  const { container } = render(<Intro />);
  const credentials = container.querySelector("[data-intro-credentials]");
  if (!(credentials instanceof HTMLElement)) throw new Error("Missing Intro credentials footer");

  const links = within(credentials).getAllByRole("link");
  expect(links).toHaveLength(2);
  expect(links.map((link) => link.getAttribute("href"))).toEqual(["#background", "#skills"]);
  expect(links[0]?.textContent).toContain(introCredentialsCopy.degree.label);
  expect(links[0]?.textContent).toContain("QUT");
  expect(links[1]?.textContent).toContain(introCredentialsCopy.stack.label);
  expect(links[1]?.textContent).toContain(introCredentialsCopy.stack.headline);
  expect(links[1]?.textContent).toContain("Power BI");
});

test("clicking a Degree or Stack footer link moves focus to its target section's heading without preventing default", () => {
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    callback(0);
    return 1;
  });
  const [, ...linked] = sections;
  const { container } = render(
    <>
      <Intro />
      {linked.map(({ id, label }) => (
        <section key={id} id={id}>
          <h2 tabIndex={-1}>{label}</h2>
        </section>
      ))}
    </>,
  );
  const credentials = container.querySelector("[data-intro-credentials]");
  if (!(credentials instanceof HTMLElement)) throw new Error("Missing Intro credentials footer");

  for (const { id, label } of [
    { id: introCredentialsCopy.degree.id, label: "Background" },
    { id: introCredentialsCopy.stack.id, label: "Skills" },
  ]) {
    const link = credentials.querySelector(`a[href="#${id}"]`);
    if (!(link instanceof HTMLAnchorElement)) throw new Error(`Missing credential link for #${id}`);
    expect(fireEvent.click(link)).toBe(true);
    expect(document.activeElement).toBe(screen.getByRole("heading", { level: 2, name: label }));
  }
});
