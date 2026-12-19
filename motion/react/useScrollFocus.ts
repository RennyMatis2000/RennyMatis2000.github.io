"use client";

import { useCallback, useEffect, useEffectEvent, useRef } from "react";
import { currentItem, focusLine } from "../engine";

/**
 * Watches scroll and viewport size and reports the index of the element under the focus line whenever it changes, at
 * most once a frame, returning a `resync` callback that forces re-evaluation against current scroll position.
 */
export function useScrollFocus(
  getItems: () => readonly Element[],
  onChange: (index: number | undefined) => void,
): () => void {
  const readItems = useEffectEvent(getItems);
  const report = useEffectEvent(onChange);
  const resyncRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let current: number | undefined;
    let frame = 0;

    const measure = (force = false): void => {
      frame = 0;
      const root = document.documentElement;
      const focus = focusLine(scrollY, root.clientHeight, root.scrollHeight - root.clientHeight);
      const index = currentItem(
        readItems().map((item) => item.getBoundingClientRect().top),
        focus,
      );
      if (!force && index === current) return;
      current = index;
      report(index);
    };

    const schedule = (): void => {
      if (frame !== 0) return;
      frame = requestAnimationFrame(() => measure(false));
    };

    resyncRef.current = () => {
      measure(true);
    };

    const observer = new ResizeObserver(schedule);
    observer.observe(document.documentElement);
    addEventListener("scroll", schedule, { passive: true, signal });
    addEventListener("resize", schedule, { passive: true, signal });
    schedule();

    return () => {
      resyncRef.current = () => undefined;
      controller.abort();
      observer.disconnect();
      if (frame !== 0) cancelAnimationFrame(frame);
    };
  }, []);

  return useCallback(() => {
    resyncRef.current();
  }, []);
}
