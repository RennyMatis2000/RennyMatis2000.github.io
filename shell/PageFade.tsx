"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, type ReactNode, type RefObject } from "react";
import { getReducedMotionQuery, useReducedMotion } from "../motion/react";
import styles from "./PageFade.module.css";
import { isCurrent } from "./pages";

const fadeInMs = 200;
const fadeOutMs = 120;
const fadeId = "page-fade";

type Leave = (event: { preventDefault: () => void }, href: string) => void;

const PageRef = createContext<RefObject<HTMLElement | null> | null>(null);

function stopFades(element: HTMLElement, finish = false): void {
  for (const animation of element.getAnimations()) {
    if (animation.id !== fadeId) continue;
    if (finish) animation.finish();
    animation.cancel();
  }
}

/** Holds the page wrapper so the menu can fade the page out before it navigates. */
export function FadeProvider({ children }: { readonly children: ReactNode }) {
  const page = useRef<HTMLElement>(null);
  useReducedMotion((reduced) => {
    if (reduced && page.current) stopFades(page.current, true);
  });
  return <PageRef value={page}>{children}</PageRef>;
}

/** Returns the menu's onNavigate handler: it fades the page out, then navigates, unless motion is reduced. */
export function useLeave(): Leave {
  const page = useContext(PageRef);
  const router = useRouter();
  const pathname = usePathname();
  return (event, href) => {
    const element = page?.current;
    if (element === null || element === undefined || isCurrent(href, pathname) || getReducedMotionQuery().matches)
      return;
    event.preventDefault();
    stopFades(element);
    element
      .animate({ opacity: [1, 0] }, { id: fadeId, duration: fadeOutMs, easing: "ease-in", fill: "forwards" })
      .finished.then(
        () => router.push(href),
        () => undefined,
      );
  };
}

/** The page wrapper: on each change of path it moves focus to the new page's h1 and fades the page in. */
export function PageFade({ children }: { readonly children: ReactNode }) {
  const page = useContext(PageRef);
  const pathname = usePathname();
  const shown = useRef(pathname);

  useEffect(() => {
    const element = page?.current;
    if (shown.current === pathname || element === null || element === undefined) return;
    shown.current = pathname;
    stopFades(element);
    element.querySelector("h1")?.focus();
    if (!getReducedMotionQuery().matches) {
      element.animate({ opacity: [0, 1] }, { id: fadeId, duration: fadeInMs, easing: "ease-out" });
    }
  }, [page, pathname]);

  return (
    <main ref={page} className={styles.page}>
      {children}
    </main>
  );
}
