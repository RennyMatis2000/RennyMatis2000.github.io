import type { ReactNode } from "react";
import type { Project } from "../../content";
import { externalLinkAttributes, Fact } from "../../ui";
import styles from "./ProjectCard.module.css";

function Standing({ category, year, team }: Pick<Project, "category" | "year" | "team">) {
  return (
    <ul className={styles.standing} role="list">
      <li>{category}</li>
      <li>{year}</li>
      <li>Team of {team.size}</li>
      <li>{team.role}</li>
    </ul>
  );
}

function OpenArrow() {
  return (
    <svg
      className={styles.arrow}
      viewBox="0 0 16 16"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M5 11L11 5M6 5h5v5" />
    </svg>
  );
}

function Lock() {
  return (
    <svg
      className={styles.lock}
      viewBox="0 0 16 16"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M4 7.5h8v6H4zM5.5 7.5V5a2.5 2.5 0 0 1 5 0v2.5" />
    </svg>
  );
}

function RepoButton({ title, repo }: Pick<Project, "title" | "repo">) {
  if (repo.visibility === "private") {
    return (
      <p className={`${styles.repo} ${styles.private}`}>
        Private repository
        <Lock />
      </p>
    );
  }
  return (
    <a
      className={styles.repo}
      href={repo.url}
      aria-label={`View code on GitHub for ${title} (opens in a new tab)`}
      {...externalLinkAttributes(true)}
    >
      View code on GitHub
      <OpenArrow />
    </a>
  );
}

/**
 * One project's card. Its screenshot keeps its own shape, with the sector it serves, the title, the business problem
 * and the short description of the value and how it works beside it; the owner's contributions, the numbers, the tech
 * stack and the code button follow in a band across the card. In a narrow column the title and description come
 * first, then the screenshot, then the band. When the repository is public, each number links to its source and the
 * code button opens the code on GitHub in a new tab. When it is private, the numbers show without links and the button
 * is a plain "Private repository" label with a lock, not a link.
 */
export function ProjectCard({ project, media }: { readonly project: Project; readonly media: ReactNode }) {
  const titleId = `${project.slug}-title`;
  const linked = project.repo.visibility === "public";
  return (
    <article className={styles.card} aria-labelledby={titleId} data-card="">
      <div className={styles.info}>
        <div className={styles.head}>
          <p className={styles.sector}>{project.sector}</p>
          <Standing category={project.category} year={project.year} team={project.team} />
          <h2 className={styles.title} id={titleId}>
            {project.title}
          </h2>
        </div>
        <p className={styles.problem}>{project.problem}</p>
        <p className={styles.purpose}>{project.purpose}</p>
      </div>
      <div className={styles.media}>{media}</div>
      <div className={styles.band}>
        <div className={styles.group}>
          <h3 className={styles.label}>My contributions</h3>
          <ul className={styles.built}>
            {project.built.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
        <div className={styles.group}>
          <h3 className={styles.label}>In numbers</h3>
          <ul className={styles.facts} role="list">
            {project.facts.map((fact) => (
              <li key={fact.label}>
                <Fact
                  value={fact.value}
                  label={fact.label}
                  source={linked ? fact.source : undefined}
                  className={styles.fact}
                />
              </li>
            ))}
          </ul>
          <h3 className={styles.label}>Tech stack</h3>
          <ul className={styles.stack} role="list">
            {project.stack.map((item) => (
              <li key={item} className={styles.chip}>
                {item}
              </li>
            ))}
          </ul>
          <RepoButton title={project.title} repo={project.repo} />
        </div>
      </div>
    </article>
  );
}
