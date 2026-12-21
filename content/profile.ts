import { publicIdentity } from "./public-identity";
import { url, type Profile } from "./types";

export const siteOrigin = "https://rennymatis2000.github.io";

const summary =
  "I studied Computer Science and Information Systems at QUT. For my industry capstone, I developed Python services to retrieve data from Delta tables and prepare briefings for academic advisers.";

export const profile: Profile = {
  name: "Renny Matis",
  claim: "Graduate Software Developer | Python, Java, SQL & Data Systems",
  summary,
  citizenship: "Australian citizen",
  location: "Brisbane, Queensland or remote",
  availability: "Available immediately",
  email: publicIdentity.email,
  github: url(publicIdentity.github),
  linkedin: url(publicIdentity.linkedin),
  intro: [
    summary,
    "At The Cove, I help people use REI Master. I also helped staff at G8 Education use their HR systems.",
  ],
};

export const profileAvailability = `${profile.citizenship}. ${profile.location}. ${profile.availability}.`;

export const resumeProfiles = {
  software: {
    claim: profile.claim,
    summary: profile.summary,
    firstSkillGroup: "Programming",
    projects: ["foodievent", "smartcookie", "second-earth"],
  },
  data: {
    claim: "Graduate Data Analyst | SQL, Python, Power BI & Databricks",
    summary:
      "I studied Computer Science and Information Systems at QUT. For my capstone, I used PySpark to prepare data for a student attrition model and built dashboard filters for academic advisers.",
    firstSkillGroup: "Data and databases",
    projects: ["second-earth", "foodievent"],
  },
  systems: {
    claim: "Graduate Systems Analyst | Business Systems & Implementation",
    summary:
      "I studied Information Systems and Computer Science at QUT after completing a business degree in Human Resources. I have helped staff use HR systems at G8 Education and supported users of REI Master at The Cove.",
    firstSkillGroup: "Analysis and delivery",
    projects: ["foodievent", "second-earth"],
  },
} as const;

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
    headline: "Python, Java and SQL",
    detail: "I use Flask and FastAPI for web applications, and Databricks and Power BI for data analysis.",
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
