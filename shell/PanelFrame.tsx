"use client";

import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { getReducedMotionQuery } from "../motion/react";
import styles from "./Panel.module.css";
import { useLayoutMode } from "./useLayoutMode";

const slideId = "panel-slide";
const bodyId = "site-panel";
const sheetId = "site-menu";

function MenuIcon({ open }: { readonly open: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
    >
      {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 8h16M4 16h16" />}
    </svg>
  );
}

function SideIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M15 6l-6 6 6 6" />
    </svg>
  );
}

function slidePage(before: number | undefined): void {
  const page = document.querySelector("main");
  if (page === null || before === undefined || getReducedMotionQuery().matches) return;
  const shift = before - page.getBoundingClientRect().left;
  for (const animation of page.getAnimations()) if (animation.id === slideId) animation.cancel();
  if (Math.abs(shift) < 1) return;
  page.animate(
    { transform: [`translateX(${shift}px)`, "translateX(0)"] },
    { id: slideId, duration: 520, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
  );
}

/**
 * The side panel's frame. On a wide screen it is a fixed column whose button slides it out to a slim rail and back,
 * moving the page with it, and the folded rail shows `name` written down its length; the menu follows the intro, and `slider`, when given, sits at the column's foot. On a phone, or wherever the column does not fit, the name heads a bar fixed to the top
 * of the screen, and its Menu button opens and closes the menu below it over a dimmed page; a tap on the dimmed page
 * only closes the menu. Without JavaScript neither button shows and the menu sits in the page.
 *
 * `data-collapsed` marks the reader's choice in every layout, and the styles fold the column only in the staged one.
 * The fit check measures the staged page with that mark, so it must never follow the layout: if it did, a fold that
 * overflows would stack the page, the stacked page would drop the mark, the open column would fit and stage the page,
 * and the mark would come back, round and round without end.
 */
export function PanelFrame({
  name,
  intro,
  menu,
  slider,
}: {
  readonly name: string;
  readonly intro: ReactNode;
  readonly menu: ReactNode;
  readonly slider?: ReactNode;
}) {
  const layout = useLayoutMode();
  const [collapsed, setCollapsed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const hidden = layout === "staged" && collapsed;
  const sheetShut = layout === "stacked" && !menuOpen;
  const sheetShown = layout === "stacked" && menuOpen;

  useEffect(() => {
    if (!sheetShown) return;
    sheet.current?.querySelector("a")?.focus({ preventScroll: true });
    const listeners = new AbortController();
    const close = (returnFocus: boolean): void => {
      setMenuOpen(false);
      if (returnFocus) menuButton.current?.focus();
    };
    document.addEventListener(
      "keydown",
      (event) => {
        if (event.key === "Escape") close(true);
      },
      { signal: listeners.signal },
    );
    document.addEventListener(
      "pointerdown",
      (event) => {
        const target = event.target instanceof Node ? event.target : null;
        if (target !== null && !header.current?.contains(target) && !scrim.current?.contains(target)) close(false);
      },
      { signal: listeners.signal },
    );
    return () => listeners.abort();
  }, [sheetShown]);

  const toggleCollapsed = (): void => {
    const before = document.querySelector("main")?.getBoundingClientRect().left;
    flushSync(() => setCollapsed((value) => !value));
    slidePage(before);
  };

  const closeOnLink = (event: MouseEvent<HTMLDivElement>): void => {
    if (event.target instanceof Element && event.target.closest("a")) setMenuOpen(false);
  };

  return (
    <>
      <header
        ref={header}
        className={styles.panel}
        data-fit-panel=""
        data-collapsed={collapsed ? "" : undefined}
        data-menu-open={sheetShown ? "" : undefined}
      >
        <div className={styles.body} id={bodyId} inert={hidden} data-fit-region="">
          <div className={styles.bar}>
            <p className={styles.name}>{name}</p>
            <button
              ref={menuButton}
              type="button"
              className={styles["menu-button"]}
              aria-expanded={menuOpen}
              aria-controls={sheetId}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <MenuIcon open={menuOpen} />
              Menu
            </button>
          </div>
          <div className={styles.intro}>{intro}</div>
          <div ref={sheet} id={sheetId} className={styles.sheet} inert={sheetShut} onClick={closeOnLink}>
            {menu}
          </div>
          <div className={styles.foot}>{slider}</div>
        </div>
        <button
          type="button"
          className={styles.collapse}
          aria-label="Side panel"
          aria-expanded={!collapsed}
          aria-controls={bodyId}
          title={collapsed ? "Show the side panel" : "Hide the side panel"}
          onClick={toggleCollapsed}
        >
          <SideIcon />
        </button>
        <p className={styles["rail-name"]} aria-hidden="true" data-rail-name="">
          {name}
        </p>
      </header>
      <div
        ref={scrim}
        className={styles.scrim}
        aria-hidden="true"
        data-scrim=""
        data-open={sheetShown ? "" : undefined}
        onClick={() => setMenuOpen(false)}
      />
    </>
  );
}
