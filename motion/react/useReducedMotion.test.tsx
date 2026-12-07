import { renderHook } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { useReducedMotion } from "./useReducedMotion";

afterEach(() => vi.unstubAllGlobals());

test("follows both system preference changes while mounted", () => {
  const query = Object.assign(new EventTarget(), { matches: false });
  const matchMedia = vi.fn(() => query);
  vi.stubGlobal("matchMedia", matchMedia);
  const changed = vi.fn();
  const { unmount } = renderHook(() => useReducedMotion(changed));
  expect(matchMedia).toHaveBeenCalledWith("(prefers-reduced-motion: reduce)");

  for (const reduced of [true, false]) {
    query.matches = reduced;
    query.dispatchEvent(new Event("change"));
    expect(changed).toHaveBeenLastCalledWith(reduced);
  }
  unmount();
  query.matches = true;
  query.dispatchEvent(new Event("change"));
  expect(changed).toHaveBeenCalledTimes(2);
});
