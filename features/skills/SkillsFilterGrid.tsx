"use client";

import { useId, useState, useRef } from "react";
import type { SkillGroup } from "../../content";
import { useReveal } from "../../motion/react";
import { LinkArrow } from "../../ui";
import {
  filterProjects,
  projectAnnouncement,
  type SkillsFilter,
  type SkillsFilterResult,
  type SkillsProject,
} from "./filter-skills";
import styles from "./Skills.module.css";

function focusedCount(count: number): "one" | "two" | undefined {
  if (count === 1) return "one";
  if (count === 2) return "two";
  return undefined;
}

function GroupIcon({ name }: { readonly name: string }) {
  function shape() {
    switch (name) {
      case "Programming":
        return <path d="M15,12 3,24l12,12m18,-24 12,12 -12,12M28,7 20,41" />;
      case "Web development":
        return (
          <>
            <rect x="4" y="8" width="40" height="32" rx="4" />
            <path d="M4 17h40M15 17v23M10 12h1m4 0h1" />
          </>
        );
      case "Data and databases":
        return (
          <>
            <ellipse cx="24" cy="10" rx="17" ry="6" />
            <path d="M7,10v28c0,8 34,8 34,0V10M7,24c0,8 34,8 34,0" />
          </>
        );
      case "AI and machine learning":
        return (
          <>
            <path d="m8,25 15,-16 17,16 -17,15L8,25h32M23,9v31" />
            <circle cx="8" cy="25" r="4" />
            <circle cx="23" cy="9" r="4" />
            <circle cx="40" cy="25" r="4" />
            <circle cx="23" cy="40" r="4" />
          </>
        );
      case "Analysis and delivery":
        return <path d="M6 40V22h7v18m7 0V12h7v28m7 0V5h7v35M2 40h44" />;
      case "Professional skills":
        return (
          <>
            <circle cx="18" cy="23" r="13" />
            <circle cx="30" cy="23" r="13" />
            <path d="M13,36 9,42l13,-6m12,-1 5,7 -13,-6" />
          </>
        );
      default:
        return <path d="M6 10h36M6 24h36M6 38h36" />;
    }
  }

  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 48 48"
      width="32"
      height="32"
      stroke="currentColor"
      strokeWidth="3"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {shape()}
    </svg>
  );
}

function ProjectFootprint({ projects }: { readonly projects: readonly SkillsProject[] }) {
  return (
    <div className={styles.footprint} aria-hidden="true">
      {projects.map(({ slug, title, stack }) => (
        <div className={styles["project-column"]} key={slug}>
          <div className={styles["column-title"]}>
            <strong className={styles["column-link"]}>
              {title}
              <LinkArrow direction="forward" />
            </strong>
          </div>
          <div className={styles["tool-list"]}>
            {stack.map((tool) => (
              <span key={tool}>{tool}</span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Filters public stack summaries without sending project records to the browser. */
export function SkillsFilterGrid({
  projectList,
  groups,
}: {
  readonly projectList: readonly SkillsProject[];
  readonly groups: readonly (SkillGroup & SkillsFilterResult)[];
}) {
  const tiles = useRef<HTMLDivElement>(null);
  useReveal(tiles);
  const [filter, setFilter] = useState<SkillsFilter>({ kind: "all" });
  const board = useId();
  const groupLabel = useId();
  const selected = groups.find((group) => filter.kind === "group" && filter.name === group.name);
  const { columns, announcement } =
    selected ?? filterProjects(projectList, filter.kind === "project" ? filter.slug : undefined);
  const reset = () => setFilter({ kind: "all" });
  return (
    <section className={styles.board} aria-labelledby="skills-by-project">
      <h3 id="skills-by-project" className={styles.subheading}>
        Tools by project
      </h3>
      <div className={styles.controls} data-skills-filters="">
        <div className={styles.toolbar}>
          <label>
            By project
            <select
              aria-controls={board}
              value={filter.kind === "project" ? filter.slug : ""}
              onChange={(event) => {
                const slug = event.currentTarget.value;
                setFilter(slug ? { kind: "project", slug } : { kind: "all" });
              }}
            >
              <option value="">Select project</option>
              {projectList.map((project) => (
                <option key={project.slug} value={project.slug}>
                  {project.title}
                </option>
              ))}
            </select>
          </label>
          <button type="button" aria-controls={board} aria-pressed={filter.kind === "all"} onClick={reset}>
            Show all
          </button>
          <div className={styles.feedback}>
            <p role="status" aria-live="polite" aria-atomic="true">
              {announcement}
            </p>
            <div className={styles.footprint} aria-hidden="true">
              {groups.map((result) => (
                <span key={result.name}>{result.announcement}</span>
              ))}
              {projectList.map((project) => (
                <span key={project.slug}>{projectAnnouncement(project)}</span>
              ))}
            </div>
          </div>
        </div>
        <div ref={tiles} className={styles.tiles} role="group" aria-label="By stack">
          {groups.map((group) => {
            const pressed = group === selected;
            const count = group.columns.length;
            return (
              <button
                type="button"
                key={group.name}
                aria-pressed={pressed}
                aria-controls={board}
                onClick={() =>
                  setFilter((current) =>
                    current.kind === "group" && current.name === group.name
                      ? { kind: "all" }
                      : { kind: "group", name: group.name },
                  )
                }
              >
                <GroupIcon name={group.name} />
                <span>{group.name}</span>{" "}
                <small>
                  {count === 0 ? group.items.length + " skills" : count === 1 ? "1 project" : count + " projects"}
                </small>
              </button>
            );
          })}
        </div>
      </div>
      <div id={board} className={styles.results} data-deal={filter.kind !== "all"}>
        <div className={styles.matches}>
          {selected && (
            <div key={selected.name} className={styles.related}>
              <strong id={groupLabel}>{selected.name}</strong>
              <ul className={styles.tags} role="list" aria-labelledby={groupLabel}>
                {selected.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          )}
          <ol
            className={styles["project-grid"]}
            data-compact={!!selected && columns.length === projectList.length}
            data-focused={focusedCount(columns.length)}
            role="list"
          >
            {columns.map(({ project, tools }) => (
              <li key={project.slug} className={styles["project-column"]}>
                <h4 className={styles["column-title"]}>
                  <a className={styles["column-link"]} href={`/projects/${project.slug}/`}>
                    {project.title}
                    <LinkArrow direction="forward" />
                  </a>
                </h4>
                <ul key={selected?.name ?? filter.kind} className={styles["tool-list"]} role="list">
                  {tools.map((tool) => (
                    <li key={tool}>{tool}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </div>
        {filter.kind !== "all" && <ProjectFootprint projects={projectList} />}
      </div>
    </section>
  );
}
