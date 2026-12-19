"use client";

import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FocusEvent,
} from "react";
import type { SectionId } from "../content";
import { useScrollFocus } from "../motion/react";
import { LinkArrow, MoonIcon, SunIcon, useHydrated } from "../ui";
import { focusAfterJump, SectionLink } from "./SectionLink";
import { currentTheme, saveTheme, subscribeTheme, type Theme } from "./theme";
import styles from "./TopBar.module.css";

/** One section navigation link shown in the top bar. */
export type TopBarLink = {
  readonly id: SectionId;
  readonly label: string;
};

/** Resume destination metadata shown at the end of the top bar navigation. */
export type TopBarResume = {
  readonly href: string;
  readonly label: string;
  readonly accessibleName: string;
};

const menuId = "sections-menu";
const controls = "a, button";
const inPlace = { preventScroll: true };

function restOfPage(bar: HTMLElement): Element[] {
  const rest: Element[] = [];
  for (let node: Element = bar; node.parentElement !== null && node !== document.body; node = node.parentElement) {
    for (const sibling of node.parentElement.children) if (sibling !== node) rest.push(sibling);
  }
  return rest;
}

function menuControls(list: HTMLElement | null): HTMLElement[] {
  return Array.from(list?.querySelectorAll<HTMLElement>(controls) ?? []);
}

function shown(element: Element): boolean {
  return element.checkVisibility({ visibilityProperty: true });
}

function counterpart(lost: Element, button: HTMLElement | null, list: HTMLElement | null): HTMLElement | undefined {
  if (lost === button) return menuControls(list)[0];
  if (button !== null && list?.contains(lost) === true) return button;
  return undefined;
}

function moveFocusOffHidden(lost: Element, button: HTMLElement | null, list: HTMLElement | null): void {
  if (shown(lost)) return;
  const next = counterpart(lost, button, list);
  if (next !== undefined && shown(next)) next.focus(inPlace);
}

function coverInView(introId: SectionId, header: HTMLElement | null): boolean {
  const cover = document.getElementById(introId);
  return cover !== null && header !== null && cover.getBoundingClientRect().bottom > header.offsetHeight + 1;
}

/**
 * Interactive client bar for the page frame: tracks the active section, switches themes, and upgrades the narrow-bar
 * link row into a focus-trapped menu sheet once hydrated (`data-menu-ready`) so blocked scripts fall back cleanly.
 */
export function TopBarClient({
  base,
  siteTitle,
  introId,
  links,
  resume,
  menuLabel,
  navLabel,
}: {
  readonly base: "#" | "/#";
  readonly siteTitle: string;
  readonly introId: SectionId;
  readonly links: readonly TopBarLink[];
  readonly resume: TopBarResume;
  readonly menuLabel: string;
  readonly navLabel: string;
}) {
  const bar = useRef<HTMLElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const nav = useRef<HTMLElement>(null);
  const focusButtonOnClose = useRef(false);
  const [open, setOpen] = useState(false);
  const menuReady = useHydrated();
  const theme = useSyncExternalStore(subscribeTheme, currentTheme, () => null);

  const close = (focusButton: boolean): void => {
    focusButtonOnClose.current = focusButton;
    setOpen(false);
  };

  const toggleTheme = (): void => {
    const next: Theme = (theme ?? currentTheme()) === "dark" ? "light" : "dark";
    saveTheme(next);
    if (!open) return;
    close(true);
    const firstId = links[0]?.id;
    if (firstId !== undefined && coverInView(introId, bar.current)) {
      requestAnimationFrame(() => document.getElementById(firstId)?.scrollIntoView());
    }
  };

  const initialSectionTarget = useEffectEvent((): SectionId | undefined => {
    if (location.hash === `#${introId}`) return introId;
    return links.find(({ id }) => location.hash === `#${id}`)?.id;
  });

  useEffect(() => {
    const target = initialSectionTarget();
    if (target !== undefined) focusAfterJump(target);
  }, []);

  useEffect(() => {
    const menuButton = button.current;
    const list = nav.current;
    if (menuButton === null) return;
    const observer = new ResizeObserver(() => {
      if (!shown(menuButton)) {
        focusButtonOnClose.current = false;
        setOpen(false);
      }
      const active = document.activeElement;
      if (active !== null) moveFocusOffHidden(active, menuButton, list);
    });
    observer.observe(menuButton);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const header = bar.current;
    const menuButton = button.current;
    const list = nav.current;
    if (header === null) return;
    if (!open) {
      if (focusButtonOnClose.current) menuButton?.focus(inPlace);
      focusButtonOnClose.current = false;
      return;
    }
    const rest = restOfPage(header);
    for (const element of rest) element.setAttribute("inert", "");
    menuControls(list)[0]?.focus(inPlace);

    const shut = (): void => {
      focusButtonOnClose.current = true;
      setOpen(false);
    };
    const outside = (event: Event): boolean => {
      const kept = event.target instanceof Element ? event.target.closest(controls) : null;
      return kept === null || (kept !== menuButton && list?.contains(kept) !== true);
    };
    const onPress = (event: Event): void => {
      event.preventDefault();
    };
    const onRelease = (event: Event): void => {
      if (!outside(event)) return;
      event.preventDefault();
      shut();
    };
    const releases = ["touchend", "click", "auxclick", "contextmenu"];
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") shut();
    };
    document.addEventListener("pointerdown", onPress, true);
    for (const type of releases) document.addEventListener(type, onRelease, true);
    document.addEventListener("keydown", onKey);
    window.addEventListener("hashchange", shut);

    return () => {
      document.removeEventListener("pointerdown", onPress, true);
      for (const type of releases) document.removeEventListener(type, onRelease, true);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("hashchange", shut);
      for (const element of rest) element.removeAttribute("inert");
    };
  }, [open]);

  useScrollFocus(
    () => links.flatMap(({ id }) => document.getElementById(id) ?? []),
    (current) => {
      const navLinks = nav.current?.querySelectorAll("[data-section-link]") ?? [];
      for (const [index, link] of navLinks.entries()) {
        if (index === current) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      }
    },
  );

  const onFocusOut = (event: FocusEvent<HTMLElement>): void => {
    if (event.relatedTarget === null) moveFocusOffHidden(event.target, button.current, nav.current);
  };

  return (
    <header ref={bar} className={styles.bar} data-menu-ready={menuReady ? "" : undefined} onBlur={onFocusOut}>
      <SectionLink className={styles.name} base={base} sectionId={introId} inert={open}>
        {siteTitle}
      </SectionLink>
      {open && (
        <span
          className={styles.sentinel}
          tabIndex={0}
          onFocus={() => menuControls(nav.current).at(-1)?.focus(inPlace)}
        />
      )}
      <button
        ref={button}
        className={styles.menu}
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => (open ? close(true) : setOpen(true))}
      >
        {menuLabel}
      </button>
      <nav ref={nav} id={menuId} className={styles.nav} aria-label={navLabel}>
        <ul className={styles.links}>
          {links.map(({ id, label }) => (
            <li key={id}>
              <SectionLink
                className={styles.link}
                base={base}
                sectionId={id}
                data-section-link=""
                onClick={() => close(false)}
              >
                {label}
              </SectionLink>
            </li>
          ))}
          <li className={styles["theme-item"]}>
            <button
              type="button"
              className={styles.theme}
              aria-label={theme === null ? undefined : theme === "dark" ? "Light theme" : "Dark theme"}
              onClick={toggleTheme}
            >
              <span className={styles["theme-label"]} data-theme-label="dark" hidden={theme === "dark"}>
                <span aria-hidden="true">
                  <MoonIcon />
                </span>
                <span>Dark</span>
              </span>
              <span className={styles["theme-label"]} data-theme-label="light" hidden={theme === "light"}>
                <span aria-hidden="true">
                  <SunIcon />
                </span>
                <span>Light</span>
              </span>
            </button>
          </li>
          <li>
            <a
              className={styles.resume}
              href={resume.href}
              aria-label={resume.accessibleName}
              onClick={() => close(true)}
            >
              {resume.label}
              <LinkArrow direction="out" />
            </a>
          </li>
        </ul>
        {open && <span className={styles.sentinel} tabIndex={0} onFocus={() => button.current?.focus(inPlace)} />}
      </nav>
    </header>
  );
}
