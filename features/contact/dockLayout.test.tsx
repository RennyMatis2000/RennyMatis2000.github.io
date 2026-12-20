import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { contactDock } from "./dockLayout";

function buildPage() {
  document.body.innerHTML = `
    <header></header>
    <main>
      <section id="intro"></section>
      <section id="projects">
        <h2>Projects</h2>
        <div data-row-controls></div>
        <p data-projects-cue>Scroll through the projects</p>
        <article data-card>
          <h3>Project Alpha</h3>
          <figure><figcaption>Figure</figcaption></figure>
          <ol><li>Step</li></ol>
          <div data-actions></div>
          <span class="ignored">Ignored</span>
        </article>
      </section>
      <section id="skills">
        <h2>Skills</h2>
        <div aria-labelledby="skills-by-project"></div>
        <span class="ignored">Ignored</span>
      </section>
      <section id="background">
        <h2>Background</h2>
        <ul><li>Role one</li></ul>
        <span class="ignored">Ignored</span>
      </section>
      <section id="contact"></section>
    </main>
  `;
  const header = document.querySelector("header");
  if (!header) throw new Error("Missing header");
  Object.defineProperty(header, "offsetHeight", { value: 64, configurable: true });
}

beforeEach(() => {
  vi.stubGlobal("innerWidth", 1024);
  vi.stubGlobal("innerHeight", 768);
});

afterEach(() => {
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

test("returns undefined when intro or contact is missing", () => {
  buildPage();
  document.getElementById("intro")?.remove();
  expect(contactDock.layout(16)).toBeUndefined();

  buildPage();
  document.getElementById("contact")?.remove();
  expect(contactDock.layout(16)).toBeUndefined();
});

test("computes fits thresholds at 16 px rem, header inset and narrow-only cue", () => {
  buildPage();

  vi.stubGlobal("innerWidth", 288);
  vi.stubGlobal("innerHeight", 512);
  const narrow = contactDock.layout(16);
  if (!narrow) throw new Error("Expected layout");
  expect(narrow.fits).toBe(true);
  expect(narrow.inset).toBe(64);
  expect(narrow.cue).toBe(document.querySelector("[data-projects-cue]"));

  vi.stubGlobal("innerWidth", 287);
  vi.stubGlobal("innerHeight", 512);
  expect(contactDock.layout(16)?.fits).toBe(false);

  vi.stubGlobal("innerWidth", 288);
  vi.stubGlobal("innerHeight", 511);
  expect(contactDock.layout(16)?.fits).toBe(false);

  vi.stubGlobal("innerWidth", 1023);
  vi.stubGlobal("innerHeight", 768);
  expect(contactDock.layout(16)?.cue).toBe(document.querySelector("[data-projects-cue]"));

  vi.stubGlobal("innerWidth", 1024);
  vi.stubGlobal("innerHeight", 768);
  expect(contactDock.layout(16)?.cue).toBeUndefined();
});

test("lists projects, skills and background regions in order with only matching items", () => {
  buildPage();
  const result = contactDock.layout(16);
  if (!result) throw new Error("Expected layout");

  expect(result.after).toBe(document.getElementById("intro"));
  expect(result.before).toBe(document.getElementById("contact"));
  expect(result.avoid.map(({ region }) => region.id)).toEqual(["projects", "skills", "background"]);

  const [projectsAvoid, skillsAvoid, backgroundAvoid] = result.avoid;
  if (!projectsAvoid || !skillsAvoid || !backgroundAvoid) throw new Error("Expected three regions");

  const cardHeading = document.querySelector("[data-card] h3");
  const projectsIgnored = document.querySelector("#projects .ignored");
  expect(projectsAvoid.items).toContain(cardHeading);
  expect(projectsAvoid.items).toContain(document.querySelector("[data-row-controls]"));
  expect(projectsAvoid.items).toContain(document.querySelector("figcaption"));
  expect(projectsAvoid.items).toContain(document.querySelector("[data-card] ol"));
  expect(projectsAvoid.items).toContain(document.querySelector("[data-actions]"));
  expect(projectsAvoid.items).not.toContain(projectsIgnored);

  expect(skillsAvoid.items).toContain(document.querySelector("[aria-labelledby=skills-by-project]"));
  expect(skillsAvoid.items).not.toContain(document.querySelector("#skills .ignored"));

  const backgroundItem = document.querySelector("#background li");
  expect(backgroundAvoid.items).toContain(backgroundItem);
  expect(backgroundAvoid.items).not.toContain(document.querySelector("#background .ignored"));
});
