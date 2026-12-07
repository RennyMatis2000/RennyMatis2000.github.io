"use client";

import { useEffectEvent, useLayoutEffect } from "react";

export function getReducedMotionQuery(): MediaQueryList {
  return window.matchMedia("(prefers-reduced-motion: reduce)");
}

export function useReducedMotion(onChange: (reduced: boolean) => void): void {
  const notify = useEffectEvent(onChange);
  useLayoutEffect(() => {
    const query = getReducedMotionQuery();
    const change = (): void => notify(query.matches);
    query.addEventListener("change", change);
    return () => query.removeEventListener("change", change);
  }, []);
}
