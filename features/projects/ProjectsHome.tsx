import { coverImage, privateRepositoryNote, projects, chapterCue } from "../../content";
import { projectLinkAttribute } from "../../shell";
import { ProjectChapter } from "./ProjectChapter";
import { ProjectRow } from "./ProjectRow";
import { ProjectSlide } from "./ProjectSlide";
import styles from "./ProjectsHome.module.css";

function ProjectsStage() {
  const sources = coverImage.wash.filter(({ src }) => Boolean(src));
  const fallback = sources[0] ?? coverImage.wash[0];
  return (
    <div className={styles.stage} aria-hidden="true" data-projects-stage="">
      <div className={styles.rail}>
        <div className={styles.wash} data-projects-wash="">
          {/* eslint-disable-next-line @next/next/no-img-element -- the static export serves the wash's WebP files at their recorded sizes */}
          <img
            src={fallback.src}
            srcSet={sources.map(({ src, width }) => `${src} ${width}w`).join(", ")}
            sizes="100vw"
            width={coverImage.width}
            height={coverImage.height}
            alt=""
            loading="lazy"
            decoding="async"
            fetchPriority="low"
            draggable={false}
          />
        </div>
      </div>
    </div>
  );
}

export function ProjectsHome() {
  return (
    <div className={styles.home} data-projects-home="">
      <ProjectRow
        linkAttribute={projectLinkAttribute}
        slides={projects.map((project) => ({
          slug: project.slug,
          title: project.title,
          face: <ProjectSlide project={project} />,
          note: privateRepositoryNote(project),
        }))}
      />
      <ol className={styles.list}>
        {projects.map((project, index) => (
          <li key={project.slug} className={styles.item}>
            <ProjectChapter project={project} index={index} />
          </li>
        ))}
      </ol>
      <p className={styles.cue} data-projects-cue="">
        {chapterCue}
      </p>
      <ProjectsStage />
    </div>
  );
}
