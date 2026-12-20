import type { Section } from "./types";

/** Each label names a section in the bar and above its heading, and each heading ends with one accented word. */
export const sections = [
  { id: "intro", label: "Intro" },
  {
    id: "projects",
    label: "Projects",
    title: "Projects with a",
    accent: "purpose.",
    lead: "I’m an IT graduate from QUT. Here are the questions behind my work.",
  },
  {
    id: "skills",
    label: "Skills",
    title: "How I",
    accent: "build.",
    lead: "From analysing requirements to testing code, here’s where I used each skill.",
  },
  {
    id: "background",
    label: "Background",
    title: "My path into",
    accent: "IT.",
    lead: "HR, hospitality and property management taught me to balance different people’s needs.",
  },
  {
    id: "contact",
    label: "Contact",
    title: "Let’s",
    accent: "talk.",
    lead: "Hiring for AI engineering, data or full-stack development? I’d love to hear what your team is building.",
  },
] as const satisfies readonly [Section, ...Section[]];

export type SectionId = (typeof sections)[number]["id"];

export const chapterCopy = {
  details: "Read project details",
  stages: "How it works",
  detailsFor: (title: string) => `Read project details for ${title}`,
  demo: "View demonstration",
  demoFor: (title: string) => `View demonstration video for ${title}`,
  repository: "GitHub",
} as const;
