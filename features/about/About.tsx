import { profile } from "../../content";
import { PageHeading } from "../../shell";
import styles from "./About.module.css";
import { Education } from "./Education";
import { SkillGroups } from "./SkillGroups";
import { Timeline } from "./Timeline";

export function About() {
  return (
    <div className={styles.about}>
      <PageHeading title="About" owner={profile.name} />
      <section className={styles.intro} aria-labelledby="introduction">
        <h2 id="introduction">Introduction</h2>
        {profile.intro.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </section>
      <Timeline />
      <SkillGroups />
      <Education />
    </div>
  );
}
