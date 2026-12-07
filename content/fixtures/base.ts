import { slug, url, type Project } from "../types";

const repoUrl = url("https://github.com/RennyMatis2000/fixture-project");

export const base: Project = {
  slug: slug("fixture"),
  title: "Fixture project",
  category: "Fixture category",
  year: 2026,
  team: { size: 3, role: "Fixture role" },
  image: { src: "/projects/foodievent-home.webp", width: 1280, height: 800, alt: "A festival homepage." },
  sector: "Education",
  problem: "A team needs a project that holds the content check to its rules.",
  purpose: "A team needs a project that holds the content check to its rules. This fixture is that project.",
  built: ["I built one thing.", "I built another thing.", "I built a third thing."],
  facts: [
    { value: 11, label: "fixture tests passing", source: repoUrl },
    { value: 12, label: "fixture tools", source: repoUrl },
  ],
  stack: ["TypeScript"],
  repo: { url: repoUrl, visibility: "public" },
};
