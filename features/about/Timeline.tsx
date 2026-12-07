import { roles } from "../../content";
import styles from "./About.module.css";
import { Month } from "./Month";

export function Timeline() {
  return (
    <section className={styles.card} aria-labelledby="experience">
      <h2 id="experience">Selected experience</h2>
      <ol className={`${styles.entries} ${styles.roles}`} role="list">
        {roles.map((role) => (
          <li key={role.title}>
            <h3>{role.title}</h3>
            <p className={styles.organisation}>{role.org}</p>
            {role.unit && <p className={styles.unit}>{role.unit}</p>}
            <p className={styles.detail}>
              <Month value={role.start} /> – {role.end === "present" ? "Present" : <Month value={role.end} />}
            </p>
            <p className={styles.summary}>{role.summary}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
