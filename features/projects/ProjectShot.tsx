import { compactImage, type Project } from "../../content";
import styles from "./ProjectShot.module.css";

const sizes = "(min-width: 64em) 36vw, min(calc(100vw - 64px), 600px)";

/**
 * A project's screenshot, in the compact and full sizes. The lead project's loads first and at once;
 * the others wait until the visitor scrolls near them.
 */
export function ProjectShot({ image, lead }: { readonly image: Project["image"]; readonly lead: boolean }) {
  const compact = compactImage(image.src);
  return (
    <div className={styles.shot} data-project-shot="">
      {/* eslint-disable-next-line @next/next/no-img-element -- the static export serves WebP screenshots at their recorded dimensions */}
      <img
        className={styles.image}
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
