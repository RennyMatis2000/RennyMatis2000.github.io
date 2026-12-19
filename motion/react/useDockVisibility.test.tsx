import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { dockVisibility, type DockLayout } from "./dockVisibility";
import { useDockVisibility, type DockOptions } from "./useDockVisibility";

beforeEach(() => {
  document.documentElement.style.fontSize = "16px";
  vi.stubGlobal("innerWidth", 375);
  vi.stubGlobal("innerHeight", 812);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.documentElement.style.removeProperty("font-size");
});

function setRect(el: Element, y: number, height: number, width = 375) {
  vi.spyOn(el, "getBoundingClientRect").mockReturnValue(DOMRect.fromRect({ x: 0, y, width, height }));
}

test("shortcuts yield to a passing workflow, then disappear as Contact arrives", () => {
  const after = document.createElement("section");
  const region = document.createElement("section");
  const workflow = document.createElement("ol");
  const before = document.createElement("section");
  const dock = document.createElement("div");

  setRect(after, -800, 800);
  setRect(region, 0, 1300);
  setRect(before, 1300, 800);
  setRect(workflow, 820, 250);
  setRect(dock, 742, 54);

  const layout: DockLayout = {
    fits: true,
    inset: 60,
    after,
    before,
    avoid: [{ region, items: [workflow] }],
  };
  const update = dockVisibility(dock, layout);
  if (!update) throw new Error("Missing update");
  expect(dock.hasAttribute("data-available")).toBe(true);

  update();
  expect(dock.hasAttribute("data-visible")).toBe(true);

  setRect(workflow, 640, 250);
  update();
  expect(dock.hasAttribute("data-visible")).toBe(false);

  setRect(workflow, 300, 250);
  update();
  expect(dock.hasAttribute("data-visible")).toBe(true);

  setRect(before, 810, 800);
  update();
  expect(dock.hasAttribute("data-visible")).toBe(false);
});

test("fits false removes data-available and data-visible and returns nothing", () => {
  const dock = document.createElement("div");
  dock.setAttribute("data-available", "");
  dock.setAttribute("data-visible", "");

  const update = dockVisibility(dock, {
    fits: false,
    inset: 60,
    after: document.createElement("section"),
    before: document.createElement("section"),
    avoid: [],
  });

  expect(update).toBeUndefined();
  expect(dock.hasAttribute("data-available")).toBe(false);
  expect(dock.hasAttribute("data-visible")).toBe(false);
});

test("holds the dock hidden until the cue clears its top edge", () => {
  const after = document.createElement("section");
  const before = document.createElement("section");
  const cue = document.createElement("p");
  const dock = document.createElement("div");

  setRect(after, -800, 800);
  setRect(before, 1300, 800);
  setRect(dock, 742, 54);
  setRect(cue, 700, 40);

  const update = dockVisibility(dock, {
    fits: true,
    inset: 60,
    after,
    before,
    cue,
    avoid: [],
  });
  if (!update) throw new Error("Missing update");

  update();
  expect(dock.hasAttribute("data-visible")).toBe(false);

  setRect(cue, 694, 40);
  update();
  expect(dock.hasAttribute("data-visible")).toBe(true);
});

test("passes the root rem to layout and re-measures when the watched media query changes", () => {
  const dock = document.createElement("div");
  const after = document.createElement("section");
  const before = document.createElement("section");
  setRect(after, -800, 800);
  setRect(before, 1300, 800);
  setRect(dock, 742, 54);

  const media = Object.assign(new EventTarget(), { matches: true });
  const matchMediaSpy = vi.fn(() => media);
  vi.stubGlobal("matchMedia", matchMediaSpy);
  document.documentElement.style.fontSize = "20px";

  const seenRems: number[] = [];
  const options: DockOptions = {
    watch: "screen and (height >= 32rem) and (forced-colors: none)",
    layout(rem) {
      seenRems.push(rem);
      return { fits: true, inset: 60, after, before, avoid: [] };
    },
  };

  renderHook(() => useDockVisibility({ current: dock }, options));
  expect(matchMediaSpy).toHaveBeenCalledWith(options.watch);
  expect(seenRems).toEqual([20]);
  expect(dock.hasAttribute("data-available")).toBe(true);
  expect(dock.hasAttribute("data-visible")).toBe(true);

  document.documentElement.style.fontSize = "24px";
  media.dispatchEvent(new Event("change"));
  vi.advanceTimersToNextFrame();
  expect(seenRems).toEqual([20, 24]);
});

test("leaves the dock attributes untouched when layout returns undefined", () => {
  const dock = document.createElement("div");
  dock.setAttribute("data-available", "");
  dock.setAttribute("data-visible", "");
  const media = Object.assign(new EventTarget(), { matches: true });
  vi.stubGlobal("matchMedia", () => media);

  const options: DockOptions = {
    watch: "screen and (height >= 32rem)",
    layout: () => undefined,
  };

  renderHook(() => useDockVisibility({ current: dock }, options));
  expect(dock.hasAttribute("data-available")).toBe(true);
  expect(dock.hasAttribute("data-visible")).toBe(true);
});
