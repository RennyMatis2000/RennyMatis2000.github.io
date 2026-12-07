import { act, cleanup, render } from "@testing-library/react";
import { useLayoutEffect, useRef } from "react";
import { afterEach, expect, test, vi } from "vitest";
import * as engine from "../engine";
import { useScroller, type ScrollerFrame } from "./useScroller";

function setup(reduced = false, pitch = 100) {
  const root = document.documentElement;
  root.dataset.layout = "staged";
  const callbacks = new Map<number, FrameRequestCallback>();
  let now = 0;
  let nextId = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  const preference = Object.assign(new EventTarget(), { matches: reduced });
  vi.stubGlobal("matchMedia", () => preference);
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    callbacks.set(++nextId, callback);
    return nextId;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => callbacks.delete(id));

  let rendered: ScrollerFrame | undefined;
  let jump: ((index: number) => void) | undefined;
  const onFrame = (frame: ScrollerFrame): void => {
    rendered = frame;
  };
  function Harness() {
    const viewport = useRef<HTMLDivElement>(null);
    const pitchRef = useRef<HTMLDivElement>(null);
    const heading = useRef<HTMLHeadingElement>(null);
    const { jumpTo } = useScroller(viewport, {
      count: 3,
      keyboardTarget: heading,
      pitchRef,
      onFrame,
    });
    useLayoutEffect(() => {
      jump = jumpTo;
      if (viewport.current) Object.defineProperty(viewport.current, "clientHeight", { value: 800 });
      if (pitchRef.current)
        vi.spyOn(pitchRef.current, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 300, pitch));
    }, [jumpTo]);
    return (
      <div>
        <a href="/about/">About</a>
        <section>
          <h1 ref={heading} tabIndex={0}>
            Projects
          </h1>
          <a href="/projects/capstone/" target="_blank" rel="noopener">
            View project
          </a>
          <div ref={viewport} data-testid="viewport">
            <div ref={pitchRef} style={{ lineHeight: "20px" }} />
            <a href="/code/">Card</a>
          </div>
        </section>
      </div>
    );
  }
  const { getByTestId, getByRole } = render(<Harness />);
  const viewport = getByTestId("viewport");
  const heading = getByRole("heading", { name: "Projects" });

  return {
    root,
    preference,
    viewport,
    view: () => rendered,
    setTime: (time: number) => (now = time),
    frame(time: number) {
      now = time;
      for (const id of [...callbacks.keys()]) {
        const callback = callbacks.get(id);
        callbacks.delete(id);
        callback?.(time);
      }
    },
    pending: () => callbacks.size,
    jumpTo: (index: number) => jump?.(index),
    wheel: (deltaY: number, deltaMode = 0, deltaX = 0) =>
      viewport.dispatchEvent(new WheelEvent("wheel", { deltaY, deltaMode, deltaX, bubbles: true, cancelable: true })),
    key: (key: string, { repeat = false, target = heading } = {}) =>
      target.dispatchEvent(new KeyboardEvent("keydown", { key, repeat, bubbles: true, cancelable: true })),
    keyUp: (key: string) => heading.dispatchEvent(new KeyboardEvent("keyup", { key, bubbles: true })),
    shellLink: getByRole("link", { name: "About" }),
    projectLink: getByRole("link", { name: "View project" }),
    cardLink: getByRole("link", { name: "Card" }),
    pointer: (type: string, clientY: number, pointerId = 1) =>
      viewport.dispatchEvent(
        new PointerEvent(type, { clientY, pointerId, pointerType: "touch", isPrimary: true, cancelable: true }),
      ),
  };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  delete document.documentElement.dataset.layout;
});

test("maps signed wheel deltas, modes and arrow keys to the engine", () => {
  const create = vi.spyOn(engine, "createScroller");
  const scroller = setup();
  const machine = create.mock.results[0];
  if (machine?.type !== "return") throw new Error("Missing scroller engine");
  const dispatch = vi.spyOn(machine.value, "dispatch");
  expect(scroller.wheel(25)).toBe(false);
  expect(dispatch).toHaveBeenLastCalledWith({ type: "wheel", deltaMode: 0, deltaY: 25, unitsPerProject: 100 });
  expect(scroller.view()?.position).toBe(0);
  scroller.frame(16);
  expect(scroller.view()).toMatchObject({ position: 0.25, viewIndex: 0 });
  expect(scroller.wheel(30)).toBe(false);
  scroller.frame(32);
  expect(scroller.view()).toMatchObject({ position: 0.55, viewIndex: 1 });
  scroller.frame(600);
  expect(scroller.view()?.position).toBe(1);
  expect(scroller.wheel(1, 1)).toBe(false);
  expect(dispatch).toHaveBeenLastCalledWith({ type: "wheel", deltaMode: 1, deltaY: 1, unitsPerProject: 5 });
  scroller.frame(1_000);
  expect(scroller.view()?.position).toBe(2);
  expect(scroller.wheel(-1, 2)).toBe(false);
  expect(dispatch).toHaveBeenLastCalledWith({
    type: "wheel",
    deltaMode: 2,
    deltaY: -1,
    unitsPerProject: 100 / window.innerHeight,
  });
  scroller.frame(1_400);
  expect(scroller.view()?.position).toBe(1);
  expect(scroller.key("ArrowDown")).toBe(false);
  scroller.frame(1_800);
  expect(scroller.view()?.position).toBe(2);
  expect(scroller.key("ArrowUp")).toBe(false);
  scroller.frame(2_200);
  expect(scroller.view()?.position).toBe(1);
  expect(scroller.key("End")).toBe(true);
});

test("a held arrow key moves once and a second deliberate press moves again", () => {
  const scroller = setup();
  expect(scroller.key("ArrowDown")).toBe(false);
  scroller.frame(32);
  expect(scroller.key("ArrowDown", { repeat: true })).toBe(true);
  scroller.frame(64);
  expect(scroller.key("ArrowDown", { repeat: true })).toBe(true);
  scroller.frame(432);
  expect(scroller.view()?.position).toBe(1);

  scroller.keyUp("ArrowDown");
  expect(scroller.key("ArrowDown")).toBe(false);
  scroller.frame(832);
  expect(scroller.view()?.position).toBe(2);
});

test("arrow keys leave shell and project controls native", () => {
  const scroller = setup();
  for (const target of [scroller.shellLink, scroller.projectLink]) {
    target.focus();
    expect(scroller.key("ArrowDown", { target })).toBe(true);
    expect(document.activeElement).toBe(target);
  }
  expect(scroller.pending()).toBe(0);
  expect(scroller.view()?.position).toBe(0);
});

test("Page keys step like arrows, and a key on the page body steps too", () => {
  const scroller = setup();
  expect(scroller.key("PageDown")).toBe(false);
  scroller.frame(400);
  expect(scroller.view()?.position).toBe(1);
  expect(scroller.key("PageUp", { target: document.body })).toBe(false);
  scroller.frame(800);
  expect(scroller.view()?.position).toBe(0);
  expect(scroller.key("ArrowUp", { target: document.body })).toBe(false);
  scroller.frame(1_200);
  expect(scroller.view()).toMatchObject({ position: -1, viewIndex: 2 });
});

test("a horizontal wheel gesture with a little vertical travel stays native", () => {
  const scroller = setup();
  expect(scroller.wheel(1, 0, 100)).toBe(true);
  expect(scroller.pending()).toBe(0);
  expect(scroller.view()?.position).toBe(0);
});

test("a same-task motion change applies to the next input", () => {
  const scroller = setup();
  scroller.preference.matches = true;
  expect(scroller.key("ArrowDown")).toBe(false);
  expect(scroller.view()?.position).toBe(1);
  expect(scroller.pending()).toBe(0);
  scroller.preference.matches = false;
  expect(scroller.key("ArrowDown")).toBe(false);
  expect(scroller.view()?.position).toBe(1);
  expect(scroller.pending()).toBeGreaterThan(0);
});

test("a same-task layout change lands the previous move and leaves the next input native", () => {
  const scroller = setup();
  expect(scroller.key("ArrowDown")).toBe(false);
  scroller.frame(32);
  scroller.root.dataset.layout = "stacked";
  expect(scroller.key("ArrowDown")).toBe(true);
  expect(scroller.view()).toMatchObject({ position: 1, layout: "stacked" });
  expect(scroller.pending()).toBe(0);
  scroller.root.dataset.layout = "staged";
  expect(scroller.key("ArrowDown")).toBe(false);
  scroller.frame(432);
  expect(scroller.view()?.position).toBe(2);
});

test("maps pointer identity, movement, release and cancellation", () => {
  const scroller = setup();
  expect(scroller.pointer("pointerdown", 95)).toBe(false);
  expect(scroller.pointer("pointermove", 35, 2)).toBe(true);
  expect(scroller.pointer("pointermove", 35)).toBe(false);
  scroller.frame(16);
  expect(scroller.view()).toMatchObject({ position: 0.6, viewIndex: 1 });
  expect(scroller.pointer("pointercancel", 35)).toBe(false);
  scroller.frame(416);
  expect(scroller.view()?.position).toBe(0);
  expect(scroller.pointer("pointerdown", 95)).toBe(false);
  expect(scroller.pointer("pointermove", 25)).toBe(false);
  scroller.frame(432);
  expect(scroller.pointer("pointerup", 25)).toBe(false);
  scroller.frame(832);
  expect(scroller.view()?.position).toBe(1);
});

test("a swipe that starts on a card's link moves one project when the link loses its touch capture, and swallows only the pointer click a swipe leaves behind", () => {
  const scroller = setup();
  const link = scroller.cardLink;
  const clicks: boolean[] = [];
  link.addEventListener("click", (event) => {
    clicks.push(event.defaultPrevented);
    event.preventDefault();
  });
  const touch = (type: string, clientY: number, pointerType = "touch"): boolean =>
    link.dispatchEvent(
      new PointerEvent(type, {
        clientY,
        pointerId: 3,
        pointerType,
        isPrimary: true,
        bubbles: true,
        cancelable: true,
      }),
    );
  const click = (detail: number): boolean =>
    link.dispatchEvent(new MouseEvent("click", { detail, bubbles: true, cancelable: true }));

  expect(touch("pointerdown", 90)).toBe(true);
  touch("pointermove", 86);
  touch("pointerup", 86);
  click(1);
  expect(clicks).toEqual([false]);
  scroller.frame(400);
  expect(scroller.view()?.position).toBe(0);

  touch("pointerdown", 90);
  touch("pointermove", 60);
  touch("lostpointercapture", 60);
  touch("pointermove", 40);
  touch("pointerup", 40);
  click(1);
  expect(clicks).toEqual([false]);
  scroller.frame(800);
  expect(scroller.view()?.position).toBe(1);

  touch("pointerdown", 90);
  touch("pointermove", 40);
  touch("pointerup", 40);
  click(0);
  expect(clicks).toEqual([false, false]);
  scroller.frame(1_200);
  touch("pointerdown", 90);
  touch("pointermove", 40);
  touch("pointerup", 40);
  touch("pointerdown", 90, "mouse");
  click(1);
  expect(clicks).toEqual([false, false, false]);
});

test("a slow 250 px drag tracks the finger and crosses halfway on a 400 px pitch", () => {
  const pitch = 400;
  const scroller = setup(false, pitch);
  expect(scroller.viewport.clientHeight).toBe(800);
  scroller.pointer("pointerdown", 600);
  scroller.setTime(500);
  scroller.pointer("pointermove", 350);
  scroller.frame(516);
  expect((scroller.view()?.position ?? 0) * pitch).toBe(250);
  scroller.setTime(800);
  scroller.pointer("pointerup", 350);
  scroller.frame(1_200);
  expect(scroller.view()?.position).toBe(1);
});

test.each(["key", "wheel"] as const)("a %s that takes over a drag releases pointer capture", (input) => {
  const listeners = vi.spyOn(EventTarget.prototype, "addEventListener");
  const scroller = setup();
  const pointerDown = listeners.mock.calls.find(
    ([type], index) => type === "pointerdown" && listeners.mock.contexts[index] === scroller.viewport,
  )?.[1];
  if (typeof pointerDown !== "function") throw new Error("Missing pointer listener");

  const setPointerCapture = vi.fn();
  const releasePointerCapture = vi.fn();
  Object.assign(scroller.viewport, { setPointerCapture, hasPointerCapture: () => true, releasePointerCapture });
  const pointerId = 7;
  const event = new PointerEvent("pointerdown", {
    clientY: 90,
    isPrimary: true,
    pointerId,
    pointerType: "touch",
    cancelable: true,
  });
  pointerDown(
    new Proxy(event, {
      get(target, property) {
        if (property === "isTrusted") return true;
        const value: unknown = Reflect.get(target, property);
        return typeof value === "function" ? value.bind(target) : value;
      },
    }),
  );
  expect(setPointerCapture).toHaveBeenCalledWith(pointerId);
  expect(scroller.pointer("pointermove", 80, pointerId)).toBe(false);
  expect(input === "key" ? scroller.key("ArrowDown") : scroller.wheel(120)).toBe(false);
  expect(releasePointerCapture).toHaveBeenCalledExactlyOnceWith(pointerId);
  expect(scroller.pointer("pointermove", 60, pointerId)).toBe(true);
});

test.each(["motion", "layout"] as const)(
  "changing %s mid-settle lands before another animation frame",
  async (setting) => {
    const scroller = setup();
    expect(scroller.key("ArrowDown")).toBe(false);
    scroller.frame(32);
    expect(scroller.view()?.position).toBeGreaterThan(0);
    expect(scroller.view()?.position).toBeLessThan(1);

    await act(() => {
      if (setting === "layout") scroller.root.dataset.layout = "stacked";
      else {
        scroller.preference.matches = true;
        scroller.preference.dispatchEvent(new Event("change"));
      }
    });
    expect(scroller.view()).toMatchObject({ position: 1, viewIndex: 1 });
    expect(scroller.pending()).toBe(0);
    expect(scroller.key("ArrowDown")).toBe(setting === "layout");
    expect(scroller.view()?.position).toBe(setting === "layout" ? 1 : 2);
  },
);

test("jumpTo lands at once during a move", () => {
  const scroller = setup();
  scroller.key("ArrowDown");
  scroller.frame(32);
  scroller.jumpTo(2);
  expect(scroller.view()).toMatchObject({ position: -1, viewIndex: 2 });
  expect(scroller.pending()).toBe(0);
});

test("paints the result when a native wheel sample expires a quiet gesture", () => {
  const scroller = setup(true);
  expect(scroller.wheel(25)).toBe(false);
  expect(scroller.view()?.position).toBe(0);
  scroller.setTime(100);
  expect(scroller.wheel(0)).toBe(true);
  expect(scroller.view()).toMatchObject({ position: 1, viewIndex: 1 });
});
