import { projects, skillGroups, type Project, type SkillGroup } from "../../content";
import { filterSkills } from "./filter-skills";
import { SkillsFilterGrid } from "./SkillsFilterGrid";
import styles from "./Skills.module.css";

/**
 * Skills: interactive project and tech-stack filters over the tools-by-project grid, followed by the skill groups
 * from content/. Keeps content imports on the server so only minimal stack fields ship to the client.
 */
export function Skills({
  projectList = projects,
  groups = skillGroups,
}: {
  readonly projectList?: readonly Project[];
  readonly groups?: readonly SkillGroup[];
} = {}) {
  const stackProjects = projectList.map(({ slug, title, stack }) => ({ slug, title, stack }));

  const categories = groups.map((group) => ({
    ...group,
    ...filterSkills(stackProjects, groups, { kind: "group", name: group.name }),
  }));

  return (
    <div className={styles.skills}>
      <SkillsFilterGrid projectList={stackProjects} groups={categories} />
      <section className={styles.fallback} aria-labelledby="skills-groups">
        <h3 id="skills-groups" className={styles.subheading}>
          Skill groups
        </h3>
        <ul className={styles["group-grid"]} role="list">
          {groups.map((group) => (
            <li key={group.name} className={styles.group}>
              <h4 className={styles["column-title"]}>{group.name}</h4>
              <ul className={styles.tags} role="list">
                {group.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
