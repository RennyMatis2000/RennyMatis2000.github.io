"use client";

import { useEffect, type RefObject } from "react";

let activeModalityListeners = 0;
let pointerDownActive = false;
const handledEvents = new WeakSet<Event>();

function handlePointerDown(): void {
  pointerDownActive = true;
}

function clearPointerDown(): void {
  pointerDownActive = false;
}

function subscribeModality(): () => void {
  if (activeModalityListeners === 0) {
    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("pointerup", clearPointerDown, true);
    document.addEventListener("pointercancel", clearPointerDown, true);
    document.addEventListener("keydown", clearPointerDown, true);
  }
  activeModalityListeners += 1;
  return () => {
    activeModalityListeners -= 1;
    if (activeModalityListeners === 0) {
      pointerDownActive = false;
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("pointerup", clearPointerDown, true);
      document.removeEventListener("pointercancel", clearPointerDown, true);
      document.removeEventListener("keydown", clearPointerDown, true);
    }
  };
}

function outlineMargin(target: Element): number {
  const style = getComputedStyle(target);
  const width = style.outlineStyle === "none" ? 0 : Number.parseFloat(style.outlineWidth) || 0;
  const offset = Number.parseFloat(style.outlineOffset) || 0;
  return Math.max(8, Math.ceil(width + Math.max(0, offset)));
}

function isFocusVisible(target: Element): boolean {
  try {
    return target.matches(":focus-visible");
  } catch {
    return false;
  }
}

/** Options for keeping keyboard-focused elements clear of a sticky bar. */
export interface FocusClearanceOptions {
  /** Selects the sticky element that focused content must stay clear of. */
  readonly sticky: string;
}

/**
 * Scrolls just enough to keep a keyboard-focused element and its focus outline clear of the sticky element and viewport
 * bottom, clamping downward scroll on oversized targets so their top edge never moves beneath the sticky element.
 * Ignores pointer-originated activation and controls inside the sticky element.
 */
export function keepClearOfSticky(target: Element, sticky: string): void {
  if (pointerDownActive || target.closest(sticky) !== null) return;
  const rect = target.getBoundingClientRect();
  if (!(rect.height > 0) || !isFocusVisible(target)) return;
  const bar = document.querySelector(sticky)?.getBoundingClientRect();
  const clearance = Math.max(0, bar?.bottom ?? 0);
  const pad = outlineMargin(target);
  if (rect.top - pad < clearance) {
    window.scrollBy({ top: rect.top - clearance - pad, behavior: "instant" });
  } else if (rect.bottom + pad > window.innerHeight) {
    const maxDown = Math.max(0, rect.top - pad - clearance);
    const delta = Math.min(rect.bottom + pad - window.innerHeight, maxDown);
    if (delta > 0) window.scrollBy({ top: delta, behavior: "instant" });
  }
}

/**
 * Attaches sticky-element focus clearance to `ref.current` for keyboard focus moves inside content containers without
 * interfering with pointer clicks or controls inside the sticky element.
 */
export function useFocusClearance(ref: RefObject<Element | null>, options: FocusClearanceOptions): void {
  const { sticky } = options;
  useEffect(() => {
    const container = ref.current;
    if (container === null) return;
    const unsubscribeModality = subscribeModality();
    const controller = new AbortController();
    container.addEventListener(
      "focusin",
      (event) => {
        if (handledEvents.has(event)) return;
        handledEvents.add(event);
        if (event.target instanceof Element) keepClearOfSticky(event.target, sticky);
      },
      { signal: controller.signal },
    );
    return () => {
      controller.abort();
      unsubscribeModality();
    };
  }, [ref, sticky]);
}
