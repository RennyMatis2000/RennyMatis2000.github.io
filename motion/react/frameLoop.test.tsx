import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { followFrames, rootRem } from "./frameLoop";

let resizeCallback: (() => void) | undefined;
const disconnectSpy = vi.fn();

beforeEach(() => {
  resizeCallback = undefined;
  disconnectSpy.mockClear();
  document.documentElement.style.fontSize = "16px";
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: ResizeObserverCallback) {
        resizeCallback = () => callback([], this);
      }
      observe() {}
      unobserve() {}
      disconnect() {
        disconnectSpy();
      }
    },
  );
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.documentElement.style.removeProperty("font-size");
});

function createMediaQueryList(): MediaQueryList {
  return Object.assign(new EventTarget(), {
    matches: true,
    media: "",
    onchange: null,
    addListener() {},
    removeListener() {},
  });
}

test("rapid scrolls share one animation frame and run updates without re-measuring", () => {
  const observed = document.createElement("div");
  const update = vi.fn();
  const measure = vi.fn(() => [update]);
  const frames = vi.spyOn(window, "requestAnimationFrame");

  const stop = followFrames(observed, measure);
  expect(measure).toHaveBeenCalledTimes(1);
  expect(update).toHaveBeenCalledTimes(1);

  window.dispatchEvent(new Event("scroll"));
  window.dispatchEvent(new Event("scroll"));
  window.dispatchEvent(new Event("scroll"));
  expect(frames).toHaveBeenCalledTimes(1);

  vi.advanceTimersToNextFrame();
  expect(measure).toHaveBeenCalledTimes(1);
  expect(update).toHaveBeenCalledTimes(2);
  stop();
});

test("re-measures after observed resize, window resize, pageshow and watched media changes", () => {
  const observed = document.createElement("div");
  const media = createMediaQueryList();
  const update = vi.fn();
  const measure = vi.fn(() => [update]);

  const stop = followFrames(observed, measure, [media]);
  expect(measure).toHaveBeenCalledTimes(1);

  resizeCallback?.();
  vi.advanceTimersToNextFrame();
  expect(measure).toHaveBeenCalledTimes(2);
  expect(update).toHaveBeenCalledTimes(2);

  window.dispatchEvent(new Event("resize"));
  vi.advanceTimersToNextFrame();
  expect(measure).toHaveBeenCalledTimes(3);

  window.dispatchEvent(new Event("pageshow"));
  vi.advanceTimersToNextFrame();
  expect(measure).toHaveBeenCalledTimes(4);

  media.dispatchEvent(new Event("change"));
  vi.advanceTimersToNextFrame();
  expect(measure).toHaveBeenCalledTimes(5);
  stop();
});

test("stop removes listeners, disconnects the observer and cancels a pending frame", () => {
  const observed = document.createElement("div");
  const media = createMediaQueryList();
  const update = vi.fn();
  const measure = vi.fn(() => [update]);
  const frames = vi.spyOn(window, "requestAnimationFrame");
  const cancel = vi.spyOn(window, "cancelAnimationFrame");

  const stop = followFrames(observed, measure, [media]);
  window.dispatchEvent(new Event("scroll"));
  expect(frames).toHaveBeenCalledTimes(1);

  stop();
  expect(disconnectSpy).toHaveBeenCalledTimes(1);
  expect(cancel).toHaveBeenCalledTimes(1);

  vi.advanceTimersToNextFrame();
  expect(update).toHaveBeenCalledTimes(1);

  frames.mockClear();
  window.dispatchEvent(new Event("scroll"));
  window.dispatchEvent(new Event("resize"));
  window.dispatchEvent(new Event("pageshow"));
  media.dispatchEvent(new Event("change"));
  expect(frames).not.toHaveBeenCalled();
});

test("rootRem reads the current root font size", () => {
  expect(rootRem()).toBe(16);
  document.documentElement.style.fontSize = "24px";
  expect(rootRem()).toBe(24);
});
