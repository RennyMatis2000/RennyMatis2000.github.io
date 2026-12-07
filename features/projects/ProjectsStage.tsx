"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { emphasis, lapOffset, tickScale, wrapPosition } from "../../motion/engine";
import { publishProjectsPosition, useScrollFocus, useScroller } from "../../motion/react";
import { Rolling } from "../../shell";
import { ProjectPips } from "./ProjectPips";
import styles from "./ProjectsHome.module.css";

export type StageProject = {
  readonly slug: string;
  readonly title: string;
  readonly card: ReactNode;
};

type StageFrame = {
  readonly position: number;
  readonly current: number;
  readonly looping: boolean;
  readonly reduced: boolean;
};

function isStaged(): boolean {
  return document.documentElement.dataset.layout === "staged";
}

function bindView(stage: HTMLElement, heading: HTMLElement, titles: readonly string[]): (frame: StageFrame) => void {
  const rows = Array.from(stage.querySelectorAll<HTMLElement>("[data-project]"));
  const ticks = Array.from(stage.querySelectorAll<HTMLElement>("[data-tick]"), (tick) => ({
    tick,
    at: Number(tick.dataset.tick),
  }));
  const pips = stage.querySelectorAll("[data-project-pip]");
  const title = stage.querySelector("[data-pip-title]");
  const count = rows.length;
  let lastCurrent: number | undefined;
  let lastLooping: boolean | undefined;

  return ({ position, current, looping, reduced }) => {
    publishProjectsPosition(looping ? wrapPosition(position, count) : position);
    for (const { tick, at } of ticks) {
      const near = looping ? position + lapOffset(at, position, count) : at;
      tick.style.setProperty("--tick", tickScale(position, near).toFixed(3));
      tick.toggleAttribute("data-current", at === current);
    }
    for (const [index, row] of rows.entries()) {
      const offset = lapOffset(index, position, count);
      if (looping) row.style.transform = `translateY(${(offset * 100).toFixed(3)}%)`;
      else row.style.removeProperty("transform");
      const shot = row.querySelector<HTMLElement>("[data-project-shot]");
      if (shot === null) continue;
      if (!looping || reduced) {
        shot.style.removeProperty("transform");
        shot.style.removeProperty("opacity");
        continue;
      }
      const { scale, opacity } = emphasis(offset);
      shot.style.transform = `scale(${scale.toFixed(4)})`;
      shot.style.opacity = opacity.toFixed(3);
    }
    if (looping !== lastLooping) {
      heading.tabIndex = looping ? 0 : -1;
      lastLooping = looping;
      lastCurrent = undefined;
    }
    if (current === lastCurrent) return;
    if (looping && lastCurrent !== undefined && rows[lastCurrent]?.contains(document.activeElement)) {
      heading.focus({ preventScroll: true });
    }
    for (const [index, row] of rows.entries()) row.inert = looping && index !== current;
    for (const [index, pip] of pips.entries()) {
      if (index === current) pip.setAttribute("aria-current", "true");
      else pip.removeAttribute("aria-current");
    }
    if (title) title.textContent = titles[current] ?? "";
    lastCurrent = current;
  };
}

/**
 * The projects, one card to a screen. Where the cards sit beside the panel, the stage holds still and a wheel notch, a
 * swipe or an arrow or Page key moves it one project, looping from the last back to the first. Elsewhere the page
 * scrolls natively through the column of cards and the stage only follows it. Either way it moves the pips and
 * publishes the position for the panel's slider. Where the stage holds still, the title of the project in view sits
 * beside the Projects heading and rolls up with each step, so it shows even with the side panel folded away.
 */
export function ProjectsStage({ projects }: { readonly projects: readonly StageProject[] }) {
  const stage = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const view = useRef<(frame: StageFrame) => void>(null);
  const titles = useRef(projects.map(({ title }) => title));

  useLayoutEffect(() => {
    if (stage.current === null || heading.current === null) return;
    view.current = bindView(stage.current, heading.current, titles.current);
    return () => {
      view.current = null;
      publishProjectsPosition(undefined);
    };
  }, []);
  const { jumpTo } = useScroller(list, {
    count: projects.length,
    keyboardTarget: heading,
    pitchRef: list,
    onFrame: ({ position, viewIndex, layout, motion }) => {
      if (layout === "staged") view.current?.({ position, current: viewIndex, looping: true, reduced: !motion });
    },
  });
  const { scrollToProject } = useScrollFocus(stage, {
    itemSelector: "[data-project]",
    onFrame: (frame) => {
      if (!isStaged()) view.current?.({ ...frame, looping: false });
    },
  });

  return (
    <div ref={stage} className={styles.stage} data-projects-stage="">
      <div className={styles.head}>
        <h1 ref={heading} className={styles.title} tabIndex={-1}>
          Projects
        </h1>
        <div className={styles.now} aria-hidden="true" data-stage-title="">
          <Rolling items={projects.map(({ slug, title }) => ({ key: slug, content: title }))} />
        </div>
      </div>
      <ProjectPips projects={projects} onSelect={(index) => (isStaged() ? jumpTo(index) : scrollToProject(index))} />
      <ol ref={list} className={styles.list}>
        {projects.map(({ slug, card }) => (
          <li key={slug} id={slug} className={styles.row} data-project={slug} data-fit-region="">
            {card}
          </li>
        ))}
      </ol>
    </div>
  );
}
