"use client";

import { useCallback, useEffectEvent, useLayoutEffect, useRef, type RefObject } from "react";
import { createScroller, type Clock, type Layout, type ScrollerInput, type ScrollerSnapshot } from "../engine";
import { getReducedMotionQuery, useReducedMotion } from "./useReducedMotion";

/** One frame of the stepping scroller: `position` counts across laps, so it keeps growing as the list loops round. */
export type ScrollerFrame = Pick<ScrollerSnapshot, "position" | "viewIndex" | "layout" | "motion">;

const steps: Readonly<Record<string, 1 | -1>> = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 };
const tapSlopPx = 8;

const browserClock: Clock = {
  now: () => performance.now(),
  frame(callback) {
    const id = requestAnimationFrame(callback);
    return () => cancelAnimationFrame(id);
  },
};

function readLayout(): Layout {
  return document.documentElement.dataset.layout === "staged" ? "staged" : "stacked";
}

function unitsPerProject(track: HTMLElement, deltaMode: 0 | 1 | 2): number {
  const pitch = track.getBoundingClientRect().height;
  if (deltaMode === 0) return pitch;
  if (deltaMode === 1) return pitch / Number.parseFloat(getComputedStyle(track).lineHeight);
  return pitch / window.innerHeight;
}

/**
 * Binds the staged layout's wheel, touch and keys to a looping scroller that moves one project per gesture, and
 * delivers each frame to `onFrame`. A wheel notch, a trackpad swipe, a touch swipe, or an arrow or Page key pressed on
 * `keyboardTarget` or the page body steps once, and past the last project it carries on to the first. In the stacked
 * layout every input is left to the page.
 */
export function useScroller(
  viewportRef: RefObject<HTMLElement | null>,
  {
    count,
    onFrame,
    keyboardTarget,
    pitchRef,
  }: {
    readonly count: number;
    readonly onFrame: (frame: ScrollerFrame) => void;
    readonly keyboardTarget: RefObject<HTMLElement | null>;
    readonly pitchRef: RefObject<HTMLElement | null>;
  },
): { readonly jumpTo: (index: number) => void } {
  const controls = useRef<{
    jumpTo(index: number): void;
    syncSettings(): void;
  }>(null);
  useReducedMotion(() => controls.current?.syncSettings());
  const draw = useEffectEvent(onFrame);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const track = pitchRef.current;
    if (viewport === null || track === null) return;

    let cancelPaint: (() => void) | undefined;
    let capturedPointer: number | undefined;
    const releasePointer = (): void => {
      if (capturedPointer !== undefined && viewport.hasPointerCapture(capturedPointer)) {
        viewport.releasePointerCapture(capturedPointer);
      }
      capturedPointer = undefined;
    };
    const paint = (snapshot: ScrollerSnapshot): void => {
      cancelPaint?.();
      cancelPaint = undefined;
      draw(snapshot);
    };
    const preference = getReducedMotionQuery();
    const scroller = createScroller({
      clock: browserClock,
      count,
      layout: readLayout(),
      motion: !preference.matches,
      onFrame: paint,
    });
    const syncSettings = (): void => {
      const { layout, motion } = scroller.getSnapshot();
      const nextLayout = readLayout();
      const nextMotion = !preference.matches;
      if (layout === nextLayout && motion === nextMotion) return;
      if (layout !== nextLayout) scroller.dispatch({ type: "layout", layout: nextLayout });
      if (motion !== nextMotion) scroller.dispatch({ type: "motion", enabled: nextMotion });
      if (nextLayout === "stacked" || !nextMotion) releasePointer();
      paint(scroller.getSnapshot());
    };

    const dispatch = (input: ScrollerInput, event: Event, cancel = true): boolean => {
      syncSettings();
      const outcome = scroller.dispatch(input);
      const handled = outcome !== "native";
      if (handled && cancel) event.preventDefault();
      if (outcome === "handled" && (input.type === "key" || input.type === "wheel")) releasePointer();
      const snapshot = scroller.getSnapshot();
      if (snapshot.layout === "staged") {
        if (!snapshot.motion) paint(snapshot);
        else cancelPaint ??= browserClock.frame(() => paint(scroller.getSnapshot()));
      }
      return handled;
    };
    const wheel = (event: WheelEvent): void => {
      const { deltaMode } = event;
      if (event.ctrlKey || event.metaKey || (deltaMode !== 0 && deltaMode !== 1 && deltaMode !== 2)) return;
      const { deltaX, deltaY } = event;
      if (Math.abs(deltaX) > Math.abs(deltaY)) return;
      dispatch({ type: "wheel", deltaMode, deltaY, unitsPerProject: unitsPerProject(track, deltaMode) }, event);
    };
    const key = (event: KeyboardEvent): void => {
      const direction = steps[event.key];
      if (
        direction === undefined ||
        event.repeat ||
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        (event.target !== keyboardTarget.current && event.target !== document.body)
      )
        return;
      dispatch({ type: "key", direction }, event);
    };
    let press: { id: number; startY: number } | undefined;
    let swiped = false;
    const capture = (event: PointerEvent): void => {
      if (!event.isTrusted || capturedPointer !== undefined) return;
      viewport.setPointerCapture(event.pointerId);
      capturedPointer = event.pointerId;
    };
    const pointer = (event: PointerEvent): void => {
      if (event.type === "pointerdown") swiped = false;
      if (!event.isPrimary || event.pointerType === "mouse") return;
      const id = event.pointerId;
      const y = event.clientY;
      switch (event.type) {
        case "pointerdown": {
          const onControl = event.target instanceof Element && event.target.closest("a, button") !== null;
          const pixelsPerProject = track.getBoundingClientRect().height;
          press = undefined;
          if (!dispatch({ type: "pointer-down", id, y, pixelsPerProject }, event, !onControl)) break;
          press = { id, startY: y };
          if (!onControl) capture(event);
          break;
        }
        case "pointermove":
          if (press?.id === id && Math.abs(y - press.startY) > tapSlopPx) {
            swiped = true;
            capture(event);
          }
          dispatch({ type: "pointer-move", id, y }, event);
          break;
        case "pointerup":
          if (press?.id === id) press = undefined;
          dispatch({ type: "pointer-up", id, y }, event);
          break;
        case "lostpointercapture":
        case "pointercancel":
          if (event.type === "lostpointercapture" && event.target !== viewport) break;
          if (id === capturedPointer) capturedPointer = undefined;
          if (press?.id === id) press = undefined;
          dispatch({ type: "pointer-cancel", id }, event);
          break;
      }
    };

    controls.current = {
      jumpTo(index) {
        syncSettings();
        scroller.jumpTo(index);
        releasePointer();
        paint(scroller.getSnapshot());
      },
      syncSettings,
    };
    const layout = new MutationObserver(syncSettings);
    layout.observe(document.documentElement, { attributeFilter: ["data-layout"] });

    const listeners = new AbortController();
    window.addEventListener("wheel", wheel, { passive: false, signal: listeners.signal });
    viewport.addEventListener(
      "click",
      (event) => {
        if (!swiped || event.detail === 0) return;
        swiped = false;
        event.preventDefault();
        event.stopPropagation();
      },
      { capture: true, signal: listeners.signal },
    );
    window.addEventListener("keydown", key, { signal: listeners.signal });
    for (const type of ["pointerdown", "pointermove", "pointerup", "pointercancel", "lostpointercapture"] as const) {
      viewport.addEventListener(type, pointer, { signal: listeners.signal });
    }

    paint(scroller.getSnapshot());
    return () => {
      listeners.abort();
      layout.disconnect();
      releasePointer();
      scroller.dispose();
      cancelPaint?.();
      controls.current = null;
    };
  }, [count, keyboardTarget, pitchRef, viewportRef]);

  const jumpTo = useCallback((index: number) => controls.current?.jumpTo(index), []);
  return { jumpTo };
}
