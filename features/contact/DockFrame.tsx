"use client";

import { useRef, type ReactNode } from "react";
import { useDockVisibility } from "../../motion/react";
import { contactDock } from "./dockLayout";

/** Client frame that wires scroll-driven dock visibility to the floating contact links. */
export function DockFrame({ className, children }: { readonly className?: string; readonly children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useDockVisibility(ref, contactDock);
  return (
    <div ref={ref} className={className} data-dock="">
      {children}
    </div>
  );
}
