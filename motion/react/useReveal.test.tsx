import { cleanup, render } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useReveal } from "./useReveal";

class StubIntersectionObserver implements IntersectionObserver {
  readonly root = null;
  readonly rootMargin = "";
  readonly scrollMargin = "";
  readonly thresholds = [0];
  readonly callback: IntersectionObserverCallback;
  readonly observe = vi.fn<(target: Element) => void>();
  readonly unobserve = vi.fn<(target: Element) => void>();
  readonly disconnect = vi.fn<() => void>();
  readonly takeRecords = (): IntersectionObserverEntry[] => [];

  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
    observers.push(this);
  }

  notify(target: Element, isIntersecting: boolean): void {
    const rect = DOMRect.fromRect();
    const entry: IntersectionObserverEntry = {
      boundingClientRect: rect,
      intersectionRatio: isIntersecting ? 1 : 0,
      intersectionRect: rect,
      isIntersecting,
      rootBounds: null,
      target,
      time: 0,
    };
    this.callback([entry], this);
  }
}

const observers: StubIntersectionObserver[] = [];

function Target({ onRender }: { readonly onRender: () => void }) {
  const ref = useRef<HTMLElement>(null);
  useReveal(ref);
  onRender();
  return <section ref={ref} data-testid="target" />;
}

beforeEach(() => {
  observers.length = 0;
  vi.stubGlobal("IntersectionObserver", StubIntersectionObserver);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("sets data-revealed once on first intersection, stops observing, and does not re-render", () => {
  const onRender = vi.fn();
  const { getByTestId } = render(<Target onRender={onRender} />);
  const target = getByTestId("target");
  const setAttribute = vi.spyOn(target, "setAttribute");

  expect(onRender).toHaveBeenCalledOnce();
  expect(observers).toHaveLength(1);
  const observer = observers[0];
  expect(observer).toBeDefined();
  if (observer === undefined) return;
  expect(observer.observe).toHaveBeenCalledExactlyOnceWith(target);
  expect(target.hasAttribute("data-reveal")).toBe(true);
  expect(target.hasAttribute("data-revealed")).toBe(false);

  observer.notify(target, false);
  expect(target.hasAttribute("data-revealed")).toBe(false);
  expect(setAttribute).not.toHaveBeenCalled();
  expect(observer.disconnect).not.toHaveBeenCalled();

  observer.notify(target, true);
  expect(target.hasAttribute("data-revealed")).toBe(true);
  expect(setAttribute).toHaveBeenCalledExactlyOnceWith("data-revealed", "");
  expect(observer.disconnect).toHaveBeenCalledOnce();
  expect(onRender).toHaveBeenCalledOnce();

  observer.notify(target, false);
  observer.notify(target, true);
  expect(setAttribute).toHaveBeenCalledOnce();
  expect(observer.disconnect).toHaveBeenCalledOnce();
  expect(onRender).toHaveBeenCalledOnce();
});

test("disconnects the observer on unmount before intersection", () => {
  const { getByTestId, unmount } = render(<Target onRender={() => undefined} />);
  const target = getByTestId("target");

  expect(observers).toHaveLength(1);
  const observer = observers[0];
  expect(observer).toBeDefined();
  if (observer === undefined) return;
  expect(observer.disconnect).not.toHaveBeenCalled();

  unmount();
  expect(observer.disconnect).toHaveBeenCalledOnce();

  observer.notify(target, true);
  expect(target.hasAttribute("data-revealed")).toBe(false);
});

test("marks an element already intersecting the viewport as revealed without hiding or observing it", () => {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 100, 800, 300));
  const { getByTestId } = render(<Target onRender={() => undefined} />);
  const target = getByTestId("target");

  expect(observers).toHaveLength(0);
  expect(target.hasAttribute("data-reveal")).toBe(false);
  expect(target.hasAttribute("data-revealed")).toBe(true);
});

test("reveals immediately without hiding when IntersectionObserver is unavailable", () => {
  vi.stubGlobal("IntersectionObserver", undefined);
  const { getByTestId } = render(<Target onRender={() => undefined} />);
  const target = getByTestId("target");

  expect(target.hasAttribute("data-reveal")).toBe(false);
  expect(target.hasAttribute("data-revealed")).toBe(true);
});
