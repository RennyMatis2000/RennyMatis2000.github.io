import { afterEach, expect, test, vi } from "vitest";
import { startFitCheck } from "./fitLayout";

function setup() {
  document.body.innerHTML = `
    <header data-fit-panel style="position: fixed"><div data-fit-region><nav></nav></div></header>
    <main></main>
    <div data-fit-probe></div>`;
  const root = document.documentElement;
  const region = document.querySelector("[data-fit-region]");
  const probe = document.querySelector("[data-fit-probe]");
  if (region === null || probe === null) throw new Error("Missing fit check fixture");

  const dimensions = { width: 100, height: 100, textSize: 16 };
  const measure = vi.fn(() => {
    expect(root.hasAttribute("data-fit-check")).toBe(true);
    return dimensions.height;
  });
  Object.defineProperties(region, {
    clientWidth: { value: 100 },
    scrollWidth: { get: () => dimensions.width },
    clientHeight: { value: 100 },
    scrollHeight: { get: measure },
  });
  vi.spyOn(probe, "getBoundingClientRect").mockImplementation(() => new DOMRect(0, 0, dimensions.textSize));

  const observe = vi.fn();
  let notify: (() => void) | undefined;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        notify = callback;
      }
      observe = observe;
    },
  );
  const listeners = vi.spyOn(window, "addEventListener");
  return { root, dimensions, measure, observe, probe, listeners, notify: () => notify?.() };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  delete document.documentElement.dataset.layout;
  document.body.replaceChildren();
});

test("measures staged synchronously and stacks when either dimension overflows", () => {
  const { root, dimensions, listeners } = setup();
  dimensions.width += 1;
  startFitCheck();
  try {
    expect(root.dataset.layout).toBe("stacked");
    expect(root.hasAttribute("data-fit-check")).toBe(false);
    dimensions.width -= 1;
    window.dispatchEvent(new Event("load"));
    expect(root.dataset.layout).toBe("staged");
    dimensions.height += 1;
    window.dispatchEvent(new Event("resize"));
    expect(root.dataset.layout).toBe("stacked");
  } finally {
    for (const [type, listener] of listeners.mock.calls) window.removeEventListener(type, listener);
  }
});

test("measures again when the side panel folds or unfolds", async () => {
  const { root, dimensions, listeners } = setup();
  startFitCheck();
  try {
    expect(root.dataset.layout).toBe("staged");
    dimensions.height += 1;
    document.querySelector("[data-fit-panel]")?.setAttribute("data-collapsed", "");
    await Promise.resolve();
    expect(root.dataset.layout).toBe("stacked");
  } finally {
    for (const [type, listener] of listeners.mock.calls) window.removeEventListener(type, listener);
  }
});

test("observes only the text-size probe and ignores deliveries at the same size", () => {
  const { root, dimensions, measure, observe, probe, listeners, notify } = setup();
  startFitCheck();
  try {
    expect(observe.mock.calls).toEqual([[probe]]);
    notify();
    expect(measure).toHaveBeenCalledTimes(1);
    dimensions.height += 1;
    dimensions.textSize *= 2;
    notify();
    expect(root.dataset.layout).toBe("stacked");
    expect(measure).toHaveBeenCalledTimes(2);
    notify();
    expect(measure).toHaveBeenCalledTimes(2);
  } finally {
    for (const [type, listener] of listeners.mock.calls) window.removeEventListener(type, listener);
  }
});
