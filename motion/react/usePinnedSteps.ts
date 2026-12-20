"use client";

import { useLayoutEffect, type RefObject } from "react";
import { pinProgress, stepIndex } from "../engine";
import { followFrames, rootRem } from "./frameLoop";

export interface PinnedStepsOptions {
  /** Selects each chapter to pin inside the container. */
  readonly chapter: string;
  /** Selects the part of a chapter that sticks under the inset. */
  readonly panel: string;
  /** Selects a chapter's ordered steps. */
  readonly step: string;
  /** The media query under which the pinned styles apply. */
  readonly media: string;
  /** The smallest viewport width, in rem, that pins. */
  readonly minWidthRem: number;
  /** The smallest viewport height, in rem, that pins. */
  readonly minHeightRem: number;
  /** The height in pixels of whatever sticks over the page, read after every resize. */
  readonly inset: () => number;
}

function pin(
  wrapper: HTMLElement,
  panelSelector: string,
  stepSelector: string,
  inset: number,
  enabled: boolean,
): (() => void) | undefined {
  const panel = wrapper.querySelector<HTMLElement>(panelSelector);
  const steps = Array.from(wrapper.querySelectorAll<HTMLElement>(stepSelector));
  wrapper.toggleAttribute("data-pinned", enabled);
  if (!enabled || !panel || panel.offsetHeight > innerHeight - inset + 1) {
    wrapper.removeAttribute("data-pinned");
    wrapper.style.removeProperty("--step");
    steps.forEach((step) => step.removeAttribute("aria-current"));
    return;
  }
  const travel = wrapper.offsetHeight - panel.offsetHeight;
  let previous = steps.findIndex((step) => step.hasAttribute("aria-current"));
  return () => {
    const next = stepIndex(pinProgress(wrapper.getBoundingClientRect().top, inset, travel), steps.length);
    if (next === previous) return;
    wrapper.style.setProperty("--step", String((next + 1) / steps.length));
    steps[previous]?.removeAttribute("aria-current");
    steps[next]?.setAttribute("aria-current", "step");
    previous = next;
  };
}

/** Upgrades ordered content only where the whole pinned panel fits. Scroll events share a single pending frame. */
export function usePinnedSteps(ref: RefObject<HTMLElement | null>, options: PinnedStepsOptions): void {
  useLayoutEffect(() => {
    const main = ref.current;
    if (!main || typeof matchMedia === "undefined" || typeof ResizeObserver === "undefined") return;
    const wrappers = Array.from(main.querySelectorAll<HTMLElement>(options.chapter));
    const media = matchMedia(options.media);
    const target = document.getElementById(location.hash.slice(1));
    const atAnchor =
      target &&
      Math.abs(target.getBoundingClientRect().top - Number.parseFloat(getComputedStyle(target).scrollMarginTop)) <= 2;

    function measure() {
      const rem = rootRem();
      const inset = options.inset();
      const enabled =
        media.matches && innerWidth >= options.minWidthRem * rem && innerHeight >= options.minHeightRem * rem;
      return wrappers.flatMap((wrapper) => pin(wrapper, options.panel, options.step, inset, enabled) ?? []);
    }

    const stop = followFrames(main, measure, [media]);
    if (atAnchor) target.scrollIntoView({ behavior: "instant" });
    return stop;
  }, [ref, options]);
}
