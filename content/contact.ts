import { contactLinks, profile } from "./profile";

/** A place to find Renny other than email, with a few words on what it holds. */
export type ContactChannel = (typeof contactChannels)[number];

/** The contact page's links beside the email card, in the order they show. */
export const contactChannels = [
  { kind: "linkedin", ...contactLinks.linkedin, note: "My profile and work history" },
  { kind: "github", ...contactLinks.github, note: "The code for each project on this site" },
  { kind: "resume", ...contactLinks.resume, note: "Experience, education and skills in one PDF" },
] as const;

/** The short facts a recruiter or teammate asks first, shown on the contact page. */
export const contactFacts: readonly { readonly term: string; readonly detail: string }[] = [
  { term: "Based in", detail: profile.location },
  { term: "Availability", detail: profile.availability },
  { term: "Time zone", detail: "Brisbane time, AEST (UTC+10) all year" },
  {
    term: "Degree",
    detail:
      "Bachelor of Information Technology at QUT, majoring in Computer Science and Information Systems. Graduated December 2026.",
  },
  {
    term: "Recent role",
    detail:
      "Project Manager, Full-stack Developer and AI Engineer on QUT's Work Integrated Learning program, March to October 2026.",
  },
  { term: "Builds with", detail: "Python, FastAPI, Databricks, Flask, Java and SQL" },
  { term: "Works across", detail: "AI engineering, automation, data and business intelligence, and business systems" },
];
