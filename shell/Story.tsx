"use client";

import { useRef, type ReactNode } from "react";
import { useFocusClearance, usePinnedSteps, type PinnedStepsOptions } from "../motion/react";

const topBar = "header";
const topBarHeight = () => document.querySelector<HTMLElement>(topBar)?.offsetHeight ?? 0;

const chapters: PinnedStepsOptions = {
  chapter: "[data-pin]",
  panel: "[data-panel]",
  step: "[data-step]",
  media: "screen and (prefers-reduced-motion: no-preference) and (forced-colors: none)",
  minWidthRem: 64,
  minHeightRem: 44,
  inset: topBarHeight,
};

/** One native scroll surface shared by the server-rendered chapters and the contact links. */
export function Story({ children }: { readonly children: ReactNode }) {
  const main = useRef<HTMLElement>(null);
  usePinnedSteps(main, chapters);
  useFocusClearance(main, { sticky: topBar });
  return (
    <main id="main" ref={main}>
      {children}
    </main>
  );
}
