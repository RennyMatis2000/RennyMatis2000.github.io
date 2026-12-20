import { chapterCopy, type Project } from "../../content";
import { formatFactValue, LinkArrow } from "../../ui";
import { DemoButton } from "./DemoButton";
import { ProjectShot } from "./ProjectShot";
import { RepoButton } from "./RepoButton";
import styles from "./ProjectChapter.module.css";

function Workflow({ stages }: Pick<Project, "stages">) {
  return (
    <ol className={styles.steps} role="list" aria-label={chapterCopy.stages}>
      {stages.map(({ label, meta, detail }, index) => (
        <li data-step="" key={label}>
          <span className={styles.number} aria-hidden="true">
            {String(index + 1).padStart(2, "0")}
          </span>
          <div>
            <strong>{label}</strong>
            <span>{meta ?? detail}</span>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** The question, evidence and actions stay together while one stage at a time comes forward. */
export function ProjectChapter({ project, index }: { readonly project: Project; readonly index: number }) {
  const { slug, title, team, outcome, image, stages, demoEmbedUrl, repo } = project;
  const titleId = `${slug}-title`;
  return (
    <article
      id={slug}
      data-project={slug}
      data-card=""
      data-pin=""
      aria-labelledby={titleId}
      className={styles.chapter}
    >
      <div data-panel="" className={styles.panel}>
        <div className={styles.head}>
          <p className={styles.role}>
            <span>{String(index + 1).padStart(2, "0")}</span>
            {team.role}
          </p>
          <h3 id={titleId} tabIndex={-1}>
            {title}
          </h3>
          <p className={styles.question}>{project.cardQuestion}</p>
        </div>
        <figure className={styles.tile}>
          <ProjectShot image={image} lead={false} />
          <figcaption>
            <strong>{formatFactValue(outcome.value)}</strong>
            <span>{outcome.label}</span>
          </figcaption>
        </figure>
        <Workflow stages={stages} />
        <div className={styles.actions} data-actions="">
          <a data-action="details" href={`/projects/${slug}/`} aria-label={chapterCopy.detailsFor(title)}>
            <span>{chapterCopy.details}</span>
            <LinkArrow direction="forward" />
          </a>
          <RepoButton title={title} repo={repo} label={chapterCopy.repository} />
          {demoEmbedUrl && <DemoButton title={title} slug={slug} />}
        </div>
      </div>
    </article>
  );
}
