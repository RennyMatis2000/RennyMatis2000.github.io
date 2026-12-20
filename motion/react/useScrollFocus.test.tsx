import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useScrollFocus } from "./useScrollFocus";

const viewport = 800;
const pageTops = [500, 1_500, 2_500];
const page: { scrollTop: number; frames: FrameRequestCallback[] } = { scrollTop: 0, frames: [] };

function item(top: number): Element {
  const element = document.createElement("section");
  element.getBoundingClientRect = () => DOMRect.fromRect({ y: top - page.scrollTop, width: 100, height: 1_000 });
  return element;
}

const items = pageTops.map(item);

function Follow({ onChange }: { readonly onChange: (index: number | undefined) => void }) {
  useScrollFocus(() => items, onChange);
  return null;
}

function scrollTo(scrollTop: number, times = 1): void {
  page.scrollTop = scrollTop;
  for (let count = 0; count < times; count += 1) window.dispatchEvent(new Event("scroll"));
}

function runFrame(): void {
  const due = page.frames.splice(0);
  for (const callback of due) callback(0);
}

beforeEach(() => {
  page.scrollTop = 0;
  page.frames = [];
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => page.frames.push(callback));
  vi.stubGlobal("cancelAnimationFrame", () => undefined);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe = () => undefined;
      disconnect = () => undefined;
    },
  );
  Object.defineProperty(window, "scrollY", { configurable: true, get: () => page.scrollTop });
  Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: viewport });
  Object.defineProperty(document.documentElement, "scrollHeight", { configurable: true, value: 3_000 });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("calls onChange only when the item in view changes, at most once a frame", () => {
  const onChange = vi.fn();
  render(<Follow onChange={onChange} />);
  expect(page.frames).toHaveLength(1);
  runFrame();
  expect(onChange).not.toHaveBeenCalled();

  scrollTo(1_000, 3);
  window.dispatchEvent(new Event("resize"));
  expect(page.frames).toHaveLength(1);
  runFrame();
  expect(onChange).toHaveBeenCalledExactlyOnceWith(0);

  scrollTo(1_050);
  runFrame();
  expect(onChange).toHaveBeenCalledOnce();

  scrollTo(2_200);
  runFrame();
  expect(onChange).toHaveBeenLastCalledWith(2);

  scrollTo(0);
  runFrame();
  expect(onChange.mock.calls).toEqual([[0], [2], [undefined]]);
});

test("never cancels the wheel, touch, keys or scrolling", () => {
  const preventDefault = vi.spyOn(Event.prototype, "preventDefault");
  render(<Follow onChange={() => undefined} />);
  for (const event of [
    new Event("scroll"),
    new Event("resize"),
    new WheelEvent("wheel", { deltaY: 120, cancelable: true }),
    new Event("touchmove", { cancelable: true }),
    new KeyboardEvent("keydown", { key: "PageDown", cancelable: true }),
  ]) {
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  }
  scrollTo(1_000);
  runFrame();
  expect(preventDefault).not.toHaveBeenCalled();
});

test("resync callback re-measures and reports the current scroll-derived index even when unchanged", () => {
  const onChange = vi.fn();
  function Synced() {
    const sync = useScrollFocus(() => items, onChange);
    return (
      <button type="button" onClick={sync}>
        Sync
      </button>
    );
  }
  const { getByRole } = render(<Synced />);
  runFrame();
  scrollTo(1_000);
  runFrame();
  expect(onChange).toHaveBeenCalledExactlyOnceWith(0);

  getByRole("button", { name: "Sync" }).click();
  expect(onChange).toHaveBeenCalledTimes(2);
  expect(onChange).toHaveBeenLastCalledWith(0);
});
