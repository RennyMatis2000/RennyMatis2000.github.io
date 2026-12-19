import styles from "./SkipLink.module.css";

/** The first link on every page: hidden until it takes focus, it jumps past the top bar to the page's `<main id="main">`. */
export function SkipLink() {
  return (
    <a className={styles.skip} href="#main">
      Skip to content
    </a>
  );
}
