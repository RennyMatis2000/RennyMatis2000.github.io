"use client";

import { useLayoutEffect, type RefObject } from "react";
import { dockVisibility, type DockLayout } from "./dockVisibility";
import { followFrames, rootRem } from "./frameLoop";

export interface DockOptions {
  /** Finds the page parts the dock must respect, measured after every resize; undefined leaves the dock untouched. */
  readonly layout: (rem: number) => DockLayout | undefined;
  /** The media query that gates the dock's styles; a change re-measures it. */
  readonly watch: string;
}

/** Measures the page layout on resize and updates the dock's visibility on scroll. */
export function useDockVisibility(ref: RefObject<HTMLElement | null>, options: DockOptions): void {
  useLayoutEffect(() => {
    const dock = ref.current;
    if (!dock || typeof matchMedia === "undefined" || typeof ResizeObserver === "undefined") return;
    const media = matchMedia(options.watch);

    const measure = () => {
      const layout = options.layout(rootRem());
      if (!layout) return [];
      const update = dockVisibility(dock, layout);
      return update ? [update] : [];
    };

    return followFrames(document.documentElement, measure, [media]);
  }, [ref, options]);
}
