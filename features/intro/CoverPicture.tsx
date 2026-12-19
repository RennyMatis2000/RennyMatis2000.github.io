import { coverImage } from "../../content";
import styles from "./Intro.module.css";

type Size = { readonly src: string; readonly width: number };

function sourceSet(sizes: readonly Size[]): string {
  return sizes
    .filter(({ src }) => Boolean(src))
    .map(({ src, width }) => `${src} ${width}w`)
    .join(", ");
}

/**
 * The opening's decorative drawing. Phones, tablets and short windows get a crop centred on the drawing as a band under
 * the bar; the wide cover fills its whole width with the full picture, behind the text.
 */
export function CoverPicture() {
  const fallback = coverImage.full.find(({ src }) => Boolean(src)) ?? coverImage.full[0];
  return (
    <picture className={styles.art} data-cover-art="">
      <source
        media="(max-width: 74.99rem), (max-height: 43.99em), (forced-colors: active)"
        srcSet={sourceSet(coverImage.band)}
        sizes="100vw"
      />
      <source srcSet={sourceSet(coverImage.full)} sizes="100vw" />
      <img
        src={fallback.src}
        width={coverImage.width}
        height={coverImage.height}
        alt=""
        decoding="async"
        fetchPriority="high"
        draggable={false}
      />
    </picture>
  );
}
