import { compactImage, type Project } from "../../content";
import styles from "./ProjectShot.module.css";

/** The screenshot sits inside a padded tile beside the chapter or above its stages. */
export const chapterShotSizes = "(min-width: 64rem) min(38rem, 46vw), min(40rem, 86vw)";

/** Image `sizes` matching the 64rem project detail hero, 960 px of media inside its gutters on wide screens. */
export const detailShotSizes = "(min-width: 64em) 960px, calc(100vw - 64px)";

/**
 * A project's screenshot, in compact and full sizes. Supports `"chapter"` (homepage figure) and
 * `"detail"` (wider case-study hero) sizing variants.
 */
export function ProjectShot({
  image,
  lead,
  variant = "chapter",
}: {
  readonly image: Project["image"];
  readonly lead: boolean;
  readonly variant?: "chapter" | "detail";
}) {
  const compact = compactImage(image.src);
  const sizes = variant === "detail" ? detailShotSizes : chapterShotSizes;
  return (
    <div className={styles.shot} data-project-shot="">
      {/* eslint-disable-next-line @next/next/no-img-element -- the static export serves WebP screenshots at their recorded dimensions */}
      <img
        className={styles.media}
        src={image.src}
        srcSet={`${compact.src} ${compact.width}w, ${image.src} ${image.width}w`}
        sizes={sizes}
        width={image.width}
        height={image.height}
        alt={image.alt}
        loading={lead ? "eager" : "lazy"}
        fetchPriority={lead ? "high" : "auto"}
        decoding="async"
        draggable={false}
      />
    </div>
  );
}
