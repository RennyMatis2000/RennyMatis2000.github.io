import { runInNewContext } from "node:vm";
import { describe, expect, test, vi } from "vitest";
import { prePaintScript } from "./PrePaint";

type Html = { readonly classes: Set<string>; readonly dataset: Record<string, string> };

function run() {
  const html: Html = { classes: new Set(), dataset: {} };
  const document = new EventTarget();
  const timer = vi.fn<(callback: () => void, delay: number) => void>(() => {
    expect(html.classes.has("js")).toBe(false);
  });
  runInNewContext(prePaintScript, {
    document: Object.assign(document, {
      documentElement: { classList: { add: (name: string) => html.classes.add(name) }, dataset: html.dataset },
    }),
    setTimeout: timer,
  });
  return { ...html, timer, finishParsing: () => document.dispatchEvent(new Event("DOMContentLoaded")) };
}

describe("the pre-paint script", () => {
  test("adds only the js class before choosing a layout", () => {
    const html = run();
    expect(html.classes).toEqual(new Set(["js"]));
    expect(html.dataset).toEqual({});
  });

  test.each([undefined, "staged", "stacked"])(
    "finishing the document preserves or supplies a layout (%s)",
    (layout) => {
      const html = run();
      expect(html.dataset.layout).toBeUndefined();
      if (layout !== undefined) html.dataset.layout = layout;
      html.finishParsing();
      expect(html.dataset.layout).toBe(layout ?? "stacked");
    },
  );

  test.each([undefined, "staged"])("the timer preserves or supplies a layout while parsing (%s)", (layout) => {
    const html = run();
    expect(html.timer).toHaveBeenCalledExactlyOnceWith(expect.any(Function), 500);
    const callback = html.timer.mock.calls[0]?.[0];
    if (callback === undefined) throw new Error("Missing fallback timer");
    if (layout !== undefined) html.dataset.layout = layout;
    callback();
    expect(html.dataset.layout).toBe(layout ?? "stacked");
  });
});
