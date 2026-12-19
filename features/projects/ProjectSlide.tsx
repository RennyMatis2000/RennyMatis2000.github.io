import { compactImage, type Project } from "../../content";
import { formatFactValue, LinkArrow } from "../../ui";
import { OutcomeSequence } from "./OutcomeSequence";
import styles from "./ProjectSlide.module.css";

/**
 * One card's face in the Projects row: the screenshot, title, the question the project answers and its headline
 * figure, or its sourced progression when it has one. The row wraps it in the link to the project's page.
 */
export function ProjectSlide({ project }: { readonly project: Project }) {
  const { title, image, cardQuestion, outcome, outcomeSequence } = project;
  const compact = compactImage(image.src);
  return (
    <>
      <span className={styles.image}>
        {/* eslint-disable-next-line @next/next/no-img-element -- the static export serves WebP screenshots at their recorded dimensions */}
        <img
          src={image.src}
          srcSet={`${compact.src} ${compact.width}w, ${image.src} ${image.width}w`}
          sizes="(min-width: 75rem) clamp(400px, 30.55vw, 440px), (min-width: 64rem) 440px, min(100vw - 4rem, 440px)"
          width={image.width}
          height={image.height}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
        />
      </span>
      <span className={styles.copy}>
        <span className={styles.title}>
          {title} <LinkArrow direction="forward" />
        </span>
        <span className={styles.question}>{cardQuestion}</span>
        {outcomeSequence?.length ? (
          <OutcomeSequence sequence={outcomeSequence} />
        ) : (
          <span className={styles.result}>
            <span className={styles.value}>{formatFactValue(outcome.value)}</span>
            <span className={styles.label}>{outcome.label}</span>
          </span>
        )}
      </span>
    </>
  );
}
