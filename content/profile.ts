import { publicIdentity } from "./public-identity";
import { url, type Profile } from "./types";

export const siteOrigin = "https://rennymatis2000.github.io";

export const profile: Profile = {
  name: "Renny Matis",
  claim: "I build AI and full-stack software that turns data, records and rules into answers people can act on.",
  summary:
    "Information Technology graduate from QUT in Computer Science and Information Systems. I build with Python, FastAPI, Databricks, Flask, Java and SQL, across AI engineering, data and business systems.",
  citizenship: "Australian citizen",
  location: "Brisbane, Queensland or remote",
  availability: "Available immediately",
  email: publicIdentity.email,
  github: url(publicIdentity.github),
  linkedin: url(publicIdentity.linkedin),
  intro: [
    "Bachelor of Information Technology graduate from QUT, majoring in Computer Science and Information Systems (graduated December 2026).",
    "I build software with Python, FastAPI, Databricks, Flask, Java and SQL. My projects span AI engineering, automation, data and business intelligence, and business systems. My experience also includes operations and stakeholder work in property management and human resources.",
  ],
};

export const profileAvailability = `${profile.citizenship}. ${profile.location}. ${profile.availability}.`;

export const notFoundCopy = {
  heading: "Page not found",
  description: "Find your way back to Renny Matis’s portfolio.",
  message: "This page may have moved. You can return to the portfolio from here.",
  homeLink: "Back to the portfolio",
};

/** The fallback line on an old page's address, ahead of the link to the section that replaced it. */
export const movedCopy = "This page is now a section of the portfolio:";

/** Where the built resume is served, from the site root. */
export const resumeHref = "/Renny_Matis_Resume.pdf";

/** Contact actions at the end of the story. */
export const contactClosing = {
  prompt: "Contact options",
  emailHref: `mailto:${profile.email}?subject=Working%20together`,
} as const;

/** Copy for the compact two-cell Degree and Stack footer in the Intro left column. */
export const introCredentialsCopy = {
  degree: {
    id: "background",
    label: "Degree",
    headline: "QUT GPA 6.364/7",
    detail: "Bachelor of Information Technology in Computer Science and Information Systems.",
  },
  stack: {
    id: "skills",
    label: "Stack",
    headline: "Python, SQL and AI",
    detail: "FastAPI, Databricks, Power BI, Flask, Java and AI agent workflows.",
  },
} as const;

/** One-line footer copyright, derived from the profile name. */
export const copyrightLine = `© 2026 ${profile.name}.`;

export const contactLinks = {
  email: {
    kind: "email",
    label: "Email",
    accessibleName: "Email",
    href: `mailto:${profile.email}`,
    external: false,
  },
  linkedin: {
    kind: "linkedin",
    label: "LinkedIn",
    accessibleName: "LinkedIn (opens in a new tab)",
    href: profile.linkedin,
    external: true,
  },
  github: {
    kind: "github",
    label: "GitHub",
    accessibleName: "GitHub (opens in a new tab)",
    href: profile.github,
    external: true,
  },
  resume: {
    kind: "resume",
    label: "Resume",
    accessibleName: "Resume (PDF)",
    href: resumeHref,
    external: false,
  },
} as const;

/** The four uniform contact link buttons in display order: Email, LinkedIn, GitHub, Resume. */
export const contactButtons = [
  contactLinks.email,
  contactLinks.linkedin,
  contactLinks.github,
  contactLinks.resume,
] as const;

export type ContactButton = (typeof contactButtons)[number];
