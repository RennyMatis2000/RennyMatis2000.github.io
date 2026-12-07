import { skillGroups } from "../../content";
import styles from "./About.module.css";

export function SkillGroups() {
  return (
    <section className={styles.card} aria-labelledby="skills">
      <h2 id="skills">Skills</h2>
      <ul className={`${styles.entries} ${styles.groups}`} role="list">
        {skillGroups.map((group) => (
          <li key={group.name}>
            <h3>{group.name}</h3>
            <ul className={styles.skills} role="list">
              {group.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
}
