import type { Project } from "../../content";
import { ProjectLink } from "../../shell";
import { formatFactValue } from "../../ui";
import styles from "./Intro.module.css";

/**
 * The strip along the bottom of the wide cover: each project's headline figure, what it counts, the project's name
 * linking to Projects with that project in the middle, and what kind of project it was with its year.
 */
export function ProjectFigures({ projectList }: { readonly projectList: readonly Project[] }) {
  return (
    <ol className={styles.figures} aria-label="Project figures" data-cover-figures="">
      {projectList.map(({ slug, title, category, year, outcome }) => (
        <li key={slug} className={styles.figure}>
          <span className={styles["figure-value"]}>{formatFactValue(outcome.value)}</span>
          <span className={styles["figure-label"]}>{outcome.coverLabel ?? outcome.label}</span>
          <ProjectLink slug={slug} className={styles["figure-name"]}>
            {title}
          </ProjectLink>
          <span className={styles["figure-kind"]}>
            {category}, {year}
          </span>
        </li>
      ))}
    </ol>
  );
}
