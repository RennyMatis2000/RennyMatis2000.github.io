import { education } from "../../content";
import styles from "./About.module.css";
import { Month } from "./Month";

export function Education() {
  return (
    <section className={styles.card} aria-labelledby="education">
      <h2 id="education">Education</h2>
      <ol className={`${styles.entries} ${styles.degrees}`} role="list">
        {education.map(({ degree, institution, majors, start, end, expected, showGraduation, gpa, honours }) => (
          <li key={degree}>
            <h3>{degree}</h3>
            <p className={styles.organisation}>{institution}</p>
            {showGraduation ? (
              <>
                <p className={styles.detail}>
                  Started <Month value={start} />
                </p>
                <p className={styles.detail}>
                  Graduated <Month value={end} />
                </p>
              </>
            ) : (
              <p className={styles.detail}>
                <Month value={start} /> – {end ? <Month value={end} /> : "Present"}
              </p>
            )}
            {expected && (
              <p className={styles.detail}>
                Expected graduation <Month value={expected} />
              </p>
            )}
            {majors && <p>{majors.join(" and ")}</p>}
            <p>
              GPA {gpa.value.toFixed(3)} out of {gpa.scale.toFixed(3)}
            </p>
            <ul className={styles.honours}>
              {honours.map((honour) => (
                <li key={honour}>{honour}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  );
}
