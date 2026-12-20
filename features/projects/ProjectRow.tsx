"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  depthPitch,
  dragThreshold,
  hopDuration,
  indexAt,
  loopOffset,
  nearestPosition,
  noteOpacity,
  settle,
  slideLook,
  wheelRest,
  wheelThreshold,
} from "./hop";
import styles from "./ProjectRow.module.css";

export type RowSlide = {
  readonly slug: string;
  readonly title: string;
  readonly face: ReactNode;
  readonly note?: string | undefined;
};

type Mover = { readonly hop: (index: number, instant?: boolean) => void; readonly step: (by: number) => void };

const twoDigits = (n: number) => String(n).padStart(2, "0");

function remember(slug: string | undefined) {
  if (slug && history.state?.project !== slug) history.replaceState({ ...history.state, project: slug }, "");
}

function linkedProject(target: EventTarget | null, attribute: string): string | undefined {
  if (!(target instanceof Element)) return undefined;
  return target.closest(`[${attribute}]`)?.getAttribute(attribute) ?? undefined;
}

function slugsOf(items: readonly HTMLElement[]): string[] {
  return items.map((item) => item.dataset.slide ?? "");
}

function slideAt(items: readonly HTMLElement[], x: number, y: number): number {
  let found = -1;
  let layer = Number.NEGATIVE_INFINITY;
  items.forEach((item, index) => {
    const box = item.getBoundingClientRect();
    const z = Number(item.style.zIndex) || 0;
    if (x >= box.left && x <= box.right && y >= box.top && y <= box.bottom && z > layer) {
      found = index;
      layer = z;
    }
  });
  return found;
}

function wireRow(
  root: HTMLElement,
  row: HTMLElement,
  linkAttribute: string,
  onSelect: (index: number) => void,
): [Mover, () => void] {
  const items = Array.from(row.children).filter((child): child is HTMLElement => child instanceof HTMLElement);
  const rolls = Array.from(root.querySelectorAll<HTMLElement>("[data-roll]"));
  const notes = Array.from(root.querySelectorAll<HTMLElement>("[data-note-for]"));
  const slugs = slugsOf(items);
  const count = items.length;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let position = 0;
  let target = 0;
  let frame = 0;
  let withDepth = false;
  let pitch = 0;

  function measure() {
    const style = getComputedStyle(row);
    withDepth = style.getPropertyValue("--row-depth").trim() === "1";
    pitch = withDepth
      ? depthPitch(row.clientWidth)
      : (items[0]?.offsetWidth ?? 0) + (Number.parseFloat(style.getPropertyValue("--row-gap")) || 0);
    root.style.setProperty("--row-pitch", `${pitch}px`);
  }

  function paint() {
    items.forEach((item, index) => {
      const look = slideLook(loopOffset(index, position, count), withDepth, pitch);
      item.style.transform = look.transform;
      item.style.opacity = String(look.opacity);
      item.style.zIndex = String(look.layer);
    });
    rolls.forEach((roll, index) => {
      const offset = loopOffset(index, position, count);
      roll.style.transform = `translateY(${(offset * 100).toFixed(2)}%)`;
      roll.style.opacity = Math.abs(offset) < 1 ? "1" : "0";
    });
    for (const note of notes) {
      note.style.opacity = String(noteOpacity(loopOffset(Number(note.dataset.noteFor), position, count)));
    }
  }

  function go(next: number, instant = false) {
    target = next;
    const index = indexAt(next, count);
    onSelect(index);
    remember(slugs[index]);
    cancelAnimationFrame(frame);
    if (instant || still.matches) {
      position = next;
      paint();
      return;
    }
    const from = position;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / hopDuration);
      position = from + (next - from) * settle(progress);
      paint();
      frame = progress < 1 ? requestAnimationFrame(tick) : 0;
    };
    frame = requestAnimationFrame(tick);
  }

  const mover: Mover = {
    hop: (index, instant) => go(nearestPosition(index, target, count), instant),
    step: (by) => go(Math.round(target) + by),
  };

  let drag: { x: number; id: number; moved: boolean; hopped: boolean } | undefined;
  let swallowClick = false;
  function down(event: PointerEvent) {
    swallowClick = false;
    if (event.button !== 0 || !event.isPrimary) return;
    drag = { x: event.clientX, id: event.pointerId, moved: false, hopped: false };
  }
  function move(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) > 6) {
      drag.moved = true;
      row.setPointerCapture(event.pointerId);
    }
    if (!drag.hopped && Math.abs(dx) > dragThreshold) {
      drag.hopped = true;
      mover.step(dx < 0 ? 1 : -1);
    }
  }
  function up(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.id) return;
    swallowClick = drag.moved;
    drag = undefined;
  }
  function click(event: MouseEvent) {
    if (swallowClick) {
      swallowClick = false;
      event.preventDefault();
      return;
    }
    const index = slideAt(items, event.clientX, event.clientY);
    if (index >= 0 && index !== indexAt(target, count)) {
      event.preventDefault();
      mover.hop(index);
    }
  }

  let travelled = 0;
  let resting = true;
  let rest = 0;
  function wheel(event: WheelEvent) {
    if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
    event.preventDefault();
    window.clearTimeout(rest);
    rest = window.setTimeout(() => {
      resting = true;
      travelled = 0;
    }, wheelRest);
    if (!resting) return;
    travelled += event.deltaX;
    if (Math.abs(travelled) > wheelThreshold) {
      mover.step(travelled > 0 ? 1 : -1);
      resting = false;
    }
  }

  function key(event: KeyboardEvent) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    mover.step(event.key === "ArrowRight" ? 1 : -1);
  }

  function linked(event: MouseEvent) {
    const index = slugs.indexOf(linkedProject(event.target, linkAttribute) ?? "");
    if (index >= 0) mover.hop(index, true);
  }

  root.setAttribute("data-ready", "");
  measure();
  const saved: unknown = history.state?.project;
  go(
    Math.max(
      0,
      slugs.findIndex((slug) => slug === saved),
    ),
    true,
  );

  const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(() => (measure(), paint()));
  observer?.observe(row);
  row.addEventListener("pointerdown", down);
  row.addEventListener("pointermove", move);
  row.addEventListener("pointerup", up);
  row.addEventListener("pointercancel", up);
  row.addEventListener("click", click, true);
  row.addEventListener("wheel", wheel, { passive: false });
  root.addEventListener("keydown", key);
  document.addEventListener("click", linked);

  return [
    mover,
    () => {
      observer?.disconnect();
      row.removeEventListener("pointerdown", down);
      row.removeEventListener("pointermove", move);
      row.removeEventListener("pointerup", up);
      row.removeEventListener("pointercancel", up);
      row.removeEventListener("click", click, true);
      row.removeEventListener("wheel", wheel);
      root.removeEventListener("keydown", key);
      document.removeEventListener("click", linked);
      cancelAnimationFrame(frame);
      window.clearTimeout(rest);
      root.removeAttribute("data-ready");
      root.style.removeProperty("--row-pitch");
      for (const element of [...items, ...rolls, ...notes]) element.removeAttribute("style");
    },
  ];
}

/**
 * The Projects row: one card per project, the current one in the middle, with Previous and Next under the cards and
 * the count and current project's name between them. Wide screens show five cards, turning, setting back and fading
 * the ones around the middle; tablets slide flat cards with the next one peeking in, and phones show one card at a
 * time. Without scripts the cards form a native sideways scroller. A click on any link carrying `linkAttribute` opens
 * the row at the project that link names.
 */
export function ProjectRow({
  slides,
  linkAttribute,
}: {
  readonly slides: readonly RowSlide[];
  readonly linkAttribute: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLUListElement>(null);
  const mover = useRef<Mover | undefined>(undefined);
  const [current, setCurrent] = useState<number | undefined>(undefined);
  const focusFollowsHop = useRef(false);
  const ready = current !== undefined;

  const select = useCallback((index: number) => {
    const active = document.activeElement;
    focusFollowsHop.current = active instanceof Element && active.closest("[data-slide]") !== null;
    setCurrent(index);
  }, []);

  useLayoutEffect(() => {
    if (current === undefined || !focusFollowsHop.current) return;
    focusFollowsHop.current = false;
    rowRef.current?.querySelectorAll<HTMLElement>("[data-slide] > a")[current]?.focus({ preventScroll: true });
  }, [current]);

  useEffect(() => {
    const root = rootRef.current;
    const row = rowRef.current;
    if (!root || !row) return;
    const [wired, unwire] = wireRow(root, row, linkAttribute, select);
    mover.current = wired;
    return () => {
      mover.current = undefined;
      unwire();
      setCurrent(undefined);
    };
  }, [linkAttribute, select]);

  const shown = slides[current ?? 0];
  return (
    <div ref={rootRef} className={styles.root} data-project-row="">
      <ul
        ref={rowRef}
        id="project-row"
        className={styles.row}
        role="list"
        aria-roledescription="carousel"
        aria-label="Project highlights"
      >
        {slides.map(({ slug, title, face, note }, index) => {
          const hidden = ready && index !== current;
          return (
            <li
              key={slug}
              className={styles.slide}
              data-slide={slug}
              aria-roledescription="slide"
              aria-label={`${index + 1} of ${slides.length}: ${title}`}
              inert={hidden || undefined}
            >
              <a
                className={styles.card}
                href={`/projects/${slug}/`}
                draggable={false}
                aria-describedby={note ? `${slug}-note` : undefined}
              >
                {face}
              </a>
            </li>
          );
        })}
      </ul>
      <div className={styles.controls} data-row-controls="">
        <button
          type="button"
          className={styles.button}
          aria-controls="project-row"
          onClick={() => mover.current?.step(-1)}
        >
          Previous
        </button>
        <div className={styles.status} aria-hidden="true">
          {slides.map(({ slug, title }, index) => (
            <span key={slug} className={styles.roll} data-roll={index}>
              <span className={styles.count}>
                <strong>{twoDigits(index + 1)}</strong> / {twoDigits(slides.length)}
              </span>
              <span className={styles.name}>{title}</span>
            </span>
          ))}
        </div>
        <button
          type="button"
          className={styles.button}
          aria-controls="project-row"
          onClick={() => mover.current?.step(1)}
        >
          Next
        </button>
        <p className={styles.announce} aria-live="polite" aria-atomic="true">
          {ready && shown ? `${shown.title}, project ${(current ?? 0) + 1} of ${slides.length}` : ""}
        </p>
      </div>
      <div className={styles.notes} aria-hidden="true">
        {slides.map(({ slug, note }, index) =>
          note ? (
            <p key={slug} id={`${slug}-note`} className={styles.note} data-note-for={index}>
              {note}
            </p>
          ) : null,
        )}
      </div>
    </div>
  );
}
