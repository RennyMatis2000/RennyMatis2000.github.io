"use client";

import { useSyncExternalStore } from "react";

/** The layout the fit check chose: `unknown` on the server and until the check or the pre-paint fallback has run. */
export type LayoutMode = "staged" | "stacked" | "unknown";

function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ["data-layout"] });
  return () => observer.disconnect();
}

function read(): LayoutMode {
  const { layout } = document.documentElement.dataset;
  return layout === "staged" || layout === "stacked" ? layout : "unknown";
}

function readOnServer(): LayoutMode {
  return "unknown";
}

/** Follows the `data-layout` attribute that the fit check and the pre-paint script set on the root element. */
export function useLayoutMode(): LayoutMode {
  return useSyncExternalStore(subscribe, read, readOnServer);
}
