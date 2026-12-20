"use client";

import { useSyncExternalStore } from "react";

const subscribeHydrated = (): (() => void) => () => undefined;

/** False in the static HTML and true once React has hydrated, for controls that only work with script. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribeHydrated,
    () => true,
    () => false,
  );
}
