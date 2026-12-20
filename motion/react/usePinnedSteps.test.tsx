import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { usePinnedSteps, type PinnedStepsOptions } from "./usePinnedSteps";

const defaultMedia = "screen and (prefers-reduced-motion: no-preference) and (forced-colors: none)";

beforeEach(() => {
  document.documentElement.style.fontSize = "16px";
  vi.stubGlobal("innerWidth", 1440);
  vi.stubGlobal("innerHeight", 900);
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
  history.replaceState(null, "", "/");
  document.body.innerHTML = "";
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.documentElement.style.removeProperty("font-size");
});

function mount(overrides: Partial<PinnedStepsOptions> = {}, markup?: string) {
  const main = document.createElement("main");
  main.innerHTML =
    markup ?? `<article data-pin><div data-panel><ol><li data-step></li><li data-step></li></ol></div></article>`;
  const options: PinnedStepsOptions = {
    chapter: "[data-pin]",
    panel: "[data-panel]",
    step: "[data-step]",
    media: defaultMedia,
    minWidthRem: 64,
    minHeightRem: 44,
    inset: () => 0,
    ...overrides,
  };
  const wrapper = main.querySelector(options.chapter);
  if (!wrapper) throw new Error("Missing chapter");
  const panel = wrapper.querySelector(options.panel);
  if (!panel) throw new Error("Missing panel");
  let top = 0;
  vi.spyOn(wrapper, "getBoundingClientRect").mockImplementation(() => DOMRect.fromRect({ y: top }));
  Object.defineProperty(wrapper, "offsetHeight", { value: 1800, configurable: true });
  Object.defineProperty(panel, "offsetHeight", { value: 900, configurable: true });
  const media = Object.assign(new EventTarget(), { matches: true });
  vi.stubGlobal("matchMedia", () => media);
  const { unmount } = renderHook(() => usePinnedSteps({ current: main }, options));
  function scroll(value: number) {
    top = value;
    window.dispatchEvent(new Event("scroll"));
  }
  return { main, media, scroll, unmount };
}

test("coalesces rapid changes, advances the steps and removes stale state on resize", () => {
  const { main, scroll, unmount } = mount();
  expect(main.querySelectorAll("[data-pinned]")).toHaveLength(1);
  const frames = vi.spyOn(window, "requestAnimationFrame");
  scroll(-200);
  scroll(-450);
  expect(frames).toHaveBeenCalledTimes(1);
  vi.advanceTimersToNextFrame();
  expect(main.querySelector("[aria-current]")).toBe(main.querySelector("[data-step]:last-child"));
  scroll(20);
  window.dispatchEvent(new Event("resize"));
  vi.advanceTimersToNextFrame();
  expect(main.querySelectorAll("[aria-current]")).toHaveLength(1);
  expect(main.querySelector("[aria-current]")).toBe(main.querySelector("[data-step]"));
  unmount();
  frames.mockClear();
  scroll(-900);
  expect(frames).not.toHaveBeenCalled();
});

test("a change in motion preference or text size restores normal reading order", () => {
  const { main, media } = mount();
  for (const [matches, size, count] of [
    [false, 16, 0],
    [true, 16, 1],
    [true, 32, 0],
  ] as const) {
    media.matches = matches;
    document.documentElement.style.fontSize = size + "px";
    media.dispatchEvent(new Event("change"));
    vi.advanceTimersToNextFrame();
    expect(main.querySelectorAll("[data-pinned]")).toHaveLength(count);
    if (!count) expect(main.querySelector("[aria-current]")).toBeNull();
  }
});

test("honours custom chapter, panel and step selectors instead of default names", () => {
  const { main, scroll } = mount(
    { chapter: "[data-chapter]", panel: "[data-sticky]", step: "[data-stage]" },
    `<section data-chapter><div data-sticky><ol><li data-stage></li><li data-stage></li></ol></div></section><article data-pin><div data-panel><ol><li data-step></li><li data-step></li></ol></div></article>`,
  );
  expect(main.querySelector("[data-chapter]")?.hasAttribute("data-pinned")).toBe(true);
  expect(main.querySelector("[data-pin]")?.hasAttribute("data-pinned")).toBe(false);
  scroll(-500);
  vi.advanceTimersToNextFrame();
  expect(main.querySelector("[aria-current]")).toBe(main.querySelector("[data-stage]:last-child"));
});

test("reads the inset callback again after a resize and shifts progress", () => {
  let currentInset = 0;
  const { main, scroll } = mount({ inset: () => currentInset });
  const panel = main.querySelector("[data-panel]");
  if (!panel) throw new Error("Missing panel");
  Object.defineProperty(panel, "offsetHeight", { value: 700, configurable: true });
  window.dispatchEvent(new Event("resize"));
  vi.advanceTimersToNextFrame();

  scroll(-500);
  vi.advanceTimersToNextFrame();
  expect(main.querySelector("[aria-current]")).toBe(main.querySelector("[data-step]:first-child"));

  currentInset = 100;
  window.dispatchEvent(new Event("resize"));
  vi.advanceTimersToNextFrame();
  expect(main.querySelector("[aria-current]")).toBe(main.querySelector("[data-step]:last-child"));
});

test("scrolls back to a hash anchor after the first pin", () => {
  const main = document.createElement("main");
  main.innerHTML = `<article data-pin><div data-panel><ol><li data-step></li><li data-step></li></ol></div></article><section id="skills"></section>`;
  document.body.append(main);
  const wrapper = main.querySelector("[data-pin]");
  const panel = main.querySelector("[data-panel]");
  const anchor = main.querySelector("#skills");
  if (!wrapper || !panel || !anchor) throw new Error("Missing fixture elements");
  Object.defineProperty(wrapper, "offsetHeight", { value: 1800 });
  Object.defineProperty(panel, "offsetHeight", { value: 900 });
  if (!(anchor instanceof HTMLElement)) throw new Error("Anchor is not an HTMLElement");
  anchor.style.scrollMarginTop = "64px";
  vi.spyOn(anchor, "getBoundingClientRect").mockReturnValue(DOMRect.fromRect({ y: 65 }));
  let pinnedBeforeRestore = false;
  const scrollIntoView = vi.fn(() => {
    pinnedBeforeRestore = wrapper.hasAttribute("data-pinned");
  });
  anchor.scrollIntoView = scrollIntoView;
  history.replaceState(null, "", "#skills");

  const media = Object.assign(new EventTarget(), { matches: true });
  vi.stubGlobal("matchMedia", () => media);
  const options: PinnedStepsOptions = {
    chapter: "[data-pin]",
    panel: "[data-panel]",
    step: "[data-step]",
    media: defaultMedia,
    minWidthRem: 64,
    minHeightRem: 44,
    inset: () => 0,
  };
  renderHook(() => usePinnedSteps({ current: main }, options));

  expect(scrollIntoView).toHaveBeenCalledWith({ behavior: "instant" });
  expect(pinnedBeforeRestore).toBe(true);
});
