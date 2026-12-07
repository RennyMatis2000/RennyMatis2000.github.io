"use client";

import { useCallback, useEffectEvent, useLayoutEffect, useRef, type RefObject } from "react";
import { focusLine, nearestProject, projectPosition } from "../engine";
import { getReducedMotionQuery, useReducedMotion } from "./useReducedMotion";

/** One frame of the page's own scrolling, in projects. */
export type ScrollFocusFrame = {
  /** The fractional project under the focus line: 1.5 is halfway between the second and third projects. */
  readonly position: number;
  /** The whole project that `position` rounds to. */
  readonly current: number;
  /** Whether the system asks for reduced motion. */
  readonly reduced: boolean;
};

function readCentres(items: readonly HTMLElement[]): number[] {
  return items.map((item) => {
    const { top, height } = item.getBoundingClientRect();
    return top + height / 2;
  });
}

/**
 * Follows the document's native scrolling over the elements in `containerRef` that match `itemSelector`, and calls
 * `onFrame` at most once per animation frame with the project under the focus line. It never takes over the wheel,
 * touch or keys. `scrollToProject` brings a project to the focus line, smoothly unless motion is reduced.
 */
export function useScrollFocus(
  containerRef: RefObject<HTMLElement | null>,
  { itemSelector, onFrame }: { readonly itemSelector: string; readonly onFrame: (frame: ScrollFocusFrame) => void },
): { readonly scrollToProject: (index: number) => void } {
  const draw = useEffectEvent(onFrame);
  const items = useRef<HTMLElement[]>([]);
  const request = useRef<() => void>(null);
  useReducedMotion(() => request.current?.());

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (container === null) return;
    items.current = Array.from(container.querySelectorAll<HTMLElement>(itemSelector));
    let frame = 0;
    const measure = (): void => {
      frame = 0;
      const root = document.documentElement;
      const maxScroll = root.scrollHeight - root.clientHeight;
      const focus = focusLine(scrollY, root.clientHeight, maxScroll);
      const position = projectPosition(readCentres(items.current), focus);
      draw({
        position,
        current: nearestProject(position, items.current.length),
        reduced: getReducedMotionQuery().matches,
      });
    };
    const schedule = (): void => {
      frame ||= requestAnimationFrame(measure);
    };
    request.current = schedule;

    const listeners = new AbortController();
    const options = { passive: true, signal: listeners.signal };
    window.addEventListener("scroll", schedule, options);
    window.addEventListener("resize", schedule, options);
    const resized = new ResizeObserver(schedule);
    resized.observe(container);
    const layout = new MutationObserver(schedule);
    layout.observe(document.documentElement, { attributeFilter: ["data-layout"] });
    measure();
    return () => {
      listeners.abort();
      resized.disconnect();
      layout.disconnect();
      cancelAnimationFrame(frame);
      request.current = null;
    };
  }, [containerRef, itemSelector]);

  const scrollToProject = useCallback((index: number) => {
    const item = items.current[index];
    if (item === undefined) return;
    const behavior = getReducedMotionQuery().matches ? "instant" : "smooth";
    const { top, height } = item.getBoundingClientRect();
    const view = document.documentElement.clientHeight;
    const offset = height > view ? Number.parseFloat(getComputedStyle(item).scrollMarginTop) || 0 : (view - height) / 2;
    scrollTo({ top: scrollY + top - offset, behavior });
  }, []);

  return { scrollToProject };
}
