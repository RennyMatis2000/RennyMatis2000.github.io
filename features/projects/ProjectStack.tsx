import styles from "./ProjectStack.module.css";

/** Non-interactive technology labels for cards and full project pages. */
export function ProjectStack({ tools }: { readonly tools: readonly string[] }) {
  return (
    <ul className={styles.stack} role="list" aria-label="Tech stack">
      {tools.map((tool) => (
        <li key={tool}>{tool}</li>
      ))}
    </ul>
  );
}
