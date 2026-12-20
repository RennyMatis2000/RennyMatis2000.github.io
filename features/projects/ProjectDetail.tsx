import type { Project } from "../../content";
import { Fact, LinkArrow } from "../../ui";
import styles from "./ProjectDetail.module.css";
import { ProjectShot } from "./ProjectShot";
import shotStyles from "./ProjectShot.module.css";
import { ProjectStack } from "./ProjectStack";
import { RepoButton } from "./RepoButton";
import { GateDiagram, StageRail } from "./StageDiagram";

/**
 * The team-size label for a project's hero metadata: `"Team of N"` for a team, `"Solo"` for one person, or
 * `undefined` when a one-person role already says it is solo.
 */
export function teamSizeLabel(team: Project["team"]): string | undefined {
  if (team.size > 1) return `Team of ${team.size}`;
  return /\bsolo\b/i.test(team.role) ? undefined : "Solo";
}

function ProjectActions({ project, className }: { readonly project: Project; readonly className: string | undefined }) {
  return (
    <div className={className} data-project-actions="">
      <a className={styles["back-link"]} href={`/#${project.slug}`}>
        <LinkArrow direction="back" />
        Back to projects
      </a>
      <RepoButton title={project.title} repo={project.repo} />
    </div>
  );
}

/**
 * The overview opens and closes with the same row, Back to projects on the left and the repository on the right.
 */
export function ProjectDetail({ project }: { readonly project: Project }) {
  const linked = project.repo.visibility === "public";
  const teamLabel = teamSizeLabel(project.team);

  return (
    <article className={styles.detail} aria-labelledby="project-detail-title">
      <header className={styles.header} data-project-hero="">
        <ProjectActions project={project} className={styles.actions} />
        <h1 id="project-detail-title" className={styles.title} tabIndex={-1}>
          {project.title}
        </h1>
        <div className={styles.meta} data-project-meta="">
          <span className={styles["meta-item"]}>{project.team.role}</span>
          {teamLabel !== undefined && <span className={styles["meta-item"]}>{teamLabel}</span>}
          <span className={styles["meta-item"]}>{project.year}</span>
          <span className={styles["meta-item"]}>{project.category}</span>
        </div>
      </header>

      <div className={styles.context} data-project-context="">
        <section aria-labelledby="detail-problem" data-project-problem="">
          <h2 id="detail-problem" className={styles["section-title"]}>
            The problem
          </h2>
          <p className={styles.prose}>{project.problem}</p>
        </section>
        <section aria-labelledby="detail-solved">
          <h2 id="detail-solved" className={styles["section-title"]}>
            What it solved
          </h2>
          <p className={styles.prose}>{project.solved}</p>
        </section>
      </div>

      {project.demoEmbedUrl && (
        <section id="demonstration" className={styles.section} aria-labelledby="detail-demonstration">
          <h2 id="detail-demonstration" className={styles["section-title"]}>
            Demonstration
          </h2>
          <iframe
            className={`${shotStyles.media} ${styles.player}`}
            src={project.demoEmbedUrl}
            title={`${project.title} demonstration video`}
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        </section>
      )}

      <section className={styles.section} aria-labelledby="detail-results" data-project-facts="">
        <h2 id="detail-results" className={styles["section-title"]}>
          Results in numbers
        </h2>
        <ul className={styles["facts-list"]} role="list" data-project-outcome="">
          {project.facts.map((fact) => (
            <li key={fact.label}>
              <Fact
                value={fact.value}
                label={fact.label}
                source={linked ? fact.source : undefined}
                className={styles["fact-item"]}
              />
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.section} aria-labelledby="detail-built">
        <h2 id="detail-built" className={styles["section-title"]}>
          What I built
        </h2>
        <p className={styles.prose}>{project.ownership}</p>
        <ProjectStack tools={project.stack} />
        <details className={styles.walkthrough}>
          <summary>How it works</summary>
          <ol className={styles["pipeline-ledger"]} role="list">
            {project.stages.map((stage, index) => (
              <li key={stage.label} className={styles["pipeline-row"]}>
                <StageRail last={index === project.stages.length - 1} />
                <div className={styles["pipeline-content"]}>
                  <h3 className={styles["stage-title"]}>{stage.label}</h3>
                  {stage.meta && <p className={styles["stage-meta"]}>{stage.meta}</p>}
                  {stage.gate && <GateDiagram gate={stage.gate} />}
                  <p className={styles["stage-step"]}>{stage.step}</p>
                </div>
              </li>
            ))}
          </ol>
        </details>
      </section>

      <figure className={styles.figure} data-project-shot="">
        <ProjectShot image={project.image} lead={true} variant="detail" />
        <figcaption className={styles.figcaption}>{project.figureCaption}</figcaption>
      </figure>

      {project.limitations !== undefined && project.limitations.length > 0 && (
        <section className={styles.section} aria-labelledby="detail-limitations">
          <h2 id="detail-limitations" className={styles["section-title"]}>
            Known limitations
          </h2>
          <ul className={styles["bullet-list"]}>
            {project.limitations.map((limitation) => (
              <li key={limitation}>{limitation}</li>
            ))}
          </ul>
        </section>
      )}

      <ProjectActions project={project} className={`${styles.actions} ${styles["bottom-actions"]}`} />
    </article>
  );
}
