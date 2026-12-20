"use client";

import type { ComponentPropsWithoutRef, MouseEvent } from "react";
import type { SectionId } from "../content";

const inPlace = { preventScroll: true };

function isPlainPrimaryClick(event: MouseEvent<HTMLAnchorElement>): boolean {
  return (
    !event.defaultPrevented &&
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

const restFrames = 120;

/**
 * Moves keyboard focus to a section's heading without scrolling, once the jump's smooth scroll has come to rest (or
 * after about two seconds). WebKit stops a smooth scroll that is still running when focus moves and leaves the heading
 * at the bottom of the window.
 */
export function focusAfterJump(id: SectionId): void {
  let last = Number.NaN;
  let frames = 0;
  const settle = () => {
    frames += 1;
    if (scrollY !== last && frames < restFrames) {
      last = scrollY;
      requestAnimationFrame(settle);
      return;
    }
    document.getElementById(id)?.querySelector<HTMLElement>("h1, h2")?.focus(inPlace);
  };
  requestAnimationFrame(settle);
}

type SectionLinkProps = Omit<ComponentPropsWithoutRef<"a">, "href"> & {
  readonly base?: "#" | "/#";
  readonly sectionId: SectionId;
};

/**
 * Plain anchor to a page section that moves keyboard focus to the section's heading once the jump comes to rest after
 * a plain primary click, without calling preventDefault.
 */
export function SectionLink({ base = "#", sectionId, onClick, ...props }: SectionLinkProps) {
  return (
    <a
      {...props}
      href={`${base}${sectionId}`}
      onClick={(event) => {
        onClick?.(event);
        if (isPlainPrimaryClick(event)) focusAfterJump(sectionId);
      }}
    />
  );
}
