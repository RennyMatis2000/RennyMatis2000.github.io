import { publicIdentity } from "./public-identity";
import { url, type Profile } from "./types";

export const siteOrigin = "https://rennymatis2000.github.io";

export const profile: Profile = {
  name: "Renny Matis",
  claim: "I build AI and full-stack software that turns data, records and rules into answers people can act on.",
  summary:
    "Information Technology graduate from QUT in Computer Science and Information Systems. I build with Python, FastAPI, Databricks, Flask, Java and SQL, across AI engineering, data and business systems.",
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

export const profileAvailability = `${profile.location}. ${profile.availability}.`;

export const pageDescriptions = {
  projects: "Explore Renny Matis’s AI and full-stack projects, with links to the code and evidence behind the results.",
  about:
    "Read about Renny Matis’s experience, technical skills and education in computer science and information systems.",
  contact: `Get in touch about the AI and full-stack projects on this site, explore the code or download the résumé. ${profileAvailability}`,
  notFound: "Find your way back to Renny Matis’s portfolio.",
};

export const notFoundCopy = {
  heading: "Page not found",
  message: "This page may have moved. You can return to the portfolio from here.",
  homeLink: "Back to Projects",
};

/** Where the built résumé is served, from the site root. */
export const resumeHref = "/Renny_Matis_Resume.pdf";

export const contactSignOff = "Have a question about a project or how it was built? Get in touch.";

const mail = { href: `mailto:${profile.email}`, external: false } as const;

export const contactLinks = {
  emailMe: { name: "Email me", ...mail },
  github: { name: "GitHub", href: profile.github, external: true },
  linkedin: { name: "LinkedIn", href: profile.linkedin, external: true },
  resume: { name: "Résumé (PDF)", href: resumeHref, external: false },
  email: { name: "Email", ...mail },
} as const;
