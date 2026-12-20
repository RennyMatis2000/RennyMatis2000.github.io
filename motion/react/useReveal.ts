"use client";

import { useEffect, type RefObject } from "react";

function isWhollyOutsideViewport(element: Element): boolean {
  const rect = element.getBoundingClientRect();
  return rect.bottom <= 0 || rect.top >= window.innerHeight || rect.right <= 0 || rect.left >= window.innerWidth;
}

/**
 * Arms `ref.current` with `data-reveal` only when it is wholly outside the viewport at mount, then marks it with
 * `data-revealed` the first time it intersects the viewport and disconnects. Elements already in view (or when
 * `IntersectionObserver` is absent) receive `data-revealed` immediately without hiding.
 */
export function useReveal(ref: RefObject<Element | null>, selector?: string): void {
  useEffect(() => {
    const element = ref.current;
    if (element === null || element.hasAttribute("data-revealed")) return;
    const target = (selector && element.querySelector(selector)) || element;
    if (typeof IntersectionObserver === "undefined" || !isWhollyOutsideViewport(target)) {
      element.setAttribute("data-revealed", "");
      return;
    }
    element.setAttribute("data-reveal", "");
    let active = true;
    const observer = new IntersectionObserver((entries) => {
      if (!active || !entries.some((entry) => entry.isIntersecting)) return;
      active = false;
      element.setAttribute("data-revealed", "");
      observer.disconnect();
    });
    observer.observe(target);
    return () => {
      if (!active) return;
      active = false;
      observer.disconnect();
    };
  }, [ref, selector]);
}
