import styles from "./ProjectPips.module.css";

type PipProject = { readonly slug: string; readonly title: string };

/**
 * One pip per project, so a new project adds a pip. Each pip's tick grows as the scroll position nears its project.
 * Each pip is an in-page link to its project, so the pips work as plain anchors without JavaScript; `onSelect` takes
 * over the click to scroll there smoothly.
 */
export function ProjectPips({
  projects,
  onSelect,
}: {
  readonly projects: readonly PipProject[];
  readonly onSelect: (index: number) => void;
}) {
  return (
    <nav className={styles.pips} aria-label="Projects" data-project-pips="">
      <ol className={styles.links}>
        {projects.map(({ slug, title }, index) => (
          <li key={slug}>
            <a
              className={styles.link}
              href={`#${slug}`}
              aria-label={title}
              data-project-pip={slug}
              onClick={(event) => {
                event.preventDefault();
                onSelect(index);
              }}
            >
              <span className={styles.tick} data-tick={index} aria-hidden="true" />
              <span className={styles.label} aria-hidden="true">
                {title}
              </span>
            </a>
          </li>
        ))}
      </ol>
      <p className={styles.status} aria-hidden="true" data-pip-title="">
        {projects[0]?.title}
      </p>
    </nav>
  );
}
