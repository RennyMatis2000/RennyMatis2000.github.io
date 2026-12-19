"use client";

import { useRef, type ReactNode } from "react";
import { useReveal } from "../motion/react";

/** Marks the opening when its heading first comes into view. */
export function RevealSection({
  id,
  className,
  label,
  children,
}: {
  readonly id: string;
  readonly className?: string;
  readonly label: string;
  readonly children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  useReveal(ref, "h2");
  return (
    <section ref={ref} id={id} className={className} aria-label={label}>
      {children}
    </section>
  );
}
