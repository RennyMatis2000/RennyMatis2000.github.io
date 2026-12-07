import fc from "fast-check";
import { describe, expect, test } from "vitest";
import {
  createScroller,
  defaultGesturePolicy,
  type Clock,
  type Direction,
  type GesturePolicy,
  type InputOutcome,
  type ScrollerInput,
  type ScrollerSnapshot,
  type WheelGesture,
  type WheelInput,
  type WheelSample,
} from "./index";

class FakeClock implements Clock {
  private time = 0;
  private pending = new Set<(timeMs: number) => void>();

  now(): number {
    return this.time;
  }

  get pendingFrames(): number {
    return this.pending.size;
  }

  frame(callback: (timeMs: number) => void): () => void {
    this.pending.add(callback);
    return () => this.pending.delete(callback);
  }

  advance(ms: number): void {
    this.time += ms;
  }

  paint(ms: number): void {
    this.advance(ms);
    const pending = [...this.pending];
    this.pending.clear();
    for (const callback of pending) callback(this.time);
  }
}

const count = 3;

function setup(policy?: GesturePolicy, onFrame?: (snapshot: ScrollerSnapshot) => void) {
  const clock = new FakeClock();
  const engine = createScroller({ clock, count, layout: "staged", motion: true, policy, onFrame });
  return { clock, engine };
}

function wheel(deltaY: number, deltaMode: WheelSample["deltaMode"] = 0): ScrollerInput {
  return { type: "wheel", deltaMode, deltaY, unitsPerProject: 400 };
}

describe("scroller on a fake clock", () => {
  test("a step settles within 400 ms without overshooting", () => {
    const rendered: ScrollerSnapshot[] = [];
    const { clock, engine } = setup(undefined, (snapshot) => rendered.push(snapshot));
    engine.dispatch({ type: "key", direction: 1 });
    expect(engine.getSnapshot()).toMatchObject({ phase: "settling", position: 0, target: 1 });
    let previous = 0;
    for (let frame = 0; frame < 25; frame++) {
      clock.paint(16);
      const { position } = engine.getSnapshot();
      expect(position).toBeGreaterThan(previous);
      expect(position).toBeLessThanOrEqual(1);
      previous = position;
    }
    expect(engine.getSnapshot()).toMatchObject({ phase: "still", position: 1, index: 1 });
    expect(rendered).toHaveLength(25);
    expect(rendered.at(-1)).toEqual(engine.getSnapshot());
    clock.paint(500);
    expect(rendered).toHaveLength(25);
  });

  test("three Down gestures visit every project and wrap one step past the last", () => {
    const { clock, engine } = setup();
    for (const [position, viewIndex] of [
      [1, 1],
      [2, 2],
      [3, 0],
    ] as const) {
      engine.dispatch({ type: "key", direction: 1 });
      clock.paint(400);
      expect(engine.getSnapshot()).toMatchObject({ phase: "still", position, target: position, viewIndex });
    }
  });

  test("Up from the first project settles one step back on the last", () => {
    const { clock, engine } = setup();
    engine.dispatch({ type: "key", direction: -1 });
    clock.paint(400);
    expect(engine.getSnapshot()).toMatchObject({ phase: "still", position: -1, target: -1, viewIndex: 2 });
  });

  test.each([1, -1] as const)("a second key in direction %i steps from the in-flight target", (direction) => {
    const { clock, engine } = setup();
    engine.dispatch({ type: "key", direction: 1 });
    clock.paint(16);
    engine.dispatch({ type: "key", direction });
    clock.paint(400);
    expect(engine.getSnapshot()).toMatchObject({ phase: "still", position: 1 + direction, viewIndex: 1 + direction });
  });

  test("a fast wheel spin at project three wraps only once and a quiet gap ends it", () => {
    const { clock, engine } = setup();
    engine.jumpTo(2);
    expect(engine.getSnapshot().position).toBe(-1);
    expect(engine.dispatch(wheel(100))).toBe("handled");
    for (let notch = 0; notch < 20; notch++) {
      clock.advance(12);
      expect(engine.dispatch(wheel(notch % 2 === 0 ? 100 : 40))).toBe("later-notch");
      expect(engine.getSnapshot().target).toBe(0);
    }
    clock.paint(160);
    expect(engine.getSnapshot()).toMatchObject({ phase: "still", position: 0, viewIndex: 0 });
    expect(engine.dispatch(wheel(1, 1))).toBe("handled");
    expect(engine.getSnapshot().target).toBe(1);
  });

  test("dragging back across the wrap stops one project from the grab", () => {
    const { engine } = setup();
    engine.dispatch({ type: "pointer-down", id: 1, y: 0, pixelsPerProject: 400 });
    engine.dispatch({ type: "pointer-move", id: 1, y: 900 });
    expect(engine.getSnapshot()).toMatchObject({ phase: "dragging", position: -1, target: 0, viewIndex: 2 });
    engine.dispatch({ type: "pointer-up", id: 1, y: 900 });
    expect(engine.getSnapshot()).toMatchObject({ phase: "still", position: -1, target: -1, viewIndex: 2 });
  });

  test("a reversal starts a new wheel gesture during the settle", () => {
    const { clock, engine } = setup();
    engine.dispatch(wheel(100));
    clock.advance(15);
    expect(engine.dispatch(wheel(-1))).toBe("later-notch");
    expect(engine.getSnapshot().target).toBe(1);
    clock.paint(25);
    const { position } = engine.getSnapshot();
    expect(position).toBeGreaterThan(0);
    expect(engine.dispatch(wheel(-100))).toBe("handled");
    expect(engine.getSnapshot()).toMatchObject({ target: 0, position, phase: "settling" });
    expect(engine.dispatch(wheel(-100))).toBe("later-notch");
    clock.paint(400);
    expect(engine.getSnapshot()).toMatchObject({ position: 0, index: 0, phase: "still" });
  });

  test("an isolated tiny rebound leaves the notch target in place", () => {
    const { clock, engine } = setup();
    engine.dispatch(wheel(100));
    clock.advance(12);
    expect(engine.dispatch(wheel(-1))).toBe("later-notch");
    clock.paint(400);
    expect(engine.getSnapshot()).toMatchObject({ position: 1, index: 1, phase: "still" });
  });

  test("sustained opposite trackpad input takes over an open notch spin", () => {
    const { clock, engine } = setup();
    engine.dispatch(wheel(100));
    clock.paint(60);
    const { position } = engine.getSnapshot();
    clock.advance(12);
    expect(engine.dispatch(wheel(-40))).toBe("later-notch");
    for (let sample = 2; sample <= 12; sample++) {
      clock.advance(12);
      expect(engine.dispatch(wheel(-40))).toBe("handled");
      const snapshot = engine.getSnapshot();
      expect(snapshot).toMatchObject({ target: 1, phase: "dragging" });
      expect(snapshot.position).toBeCloseTo(position - Math.min(1, (sample * 40) / 400), 12);
    }
    clock.paint(100);
    expect(engine.getSnapshot()).toMatchObject({ target: 0, phase: "settling" });
    clock.paint(400);
    expect(engine.getSnapshot()).toMatchObject({ position: 0, target: 0, index: 0, phase: "still" });
  });

  test("turning motion off mid-settle lands at once and cancels the frame", () => {
    const render = { frames: 0 };
    const { clock, engine } = setup(undefined, () => render.frames++);
    engine.dispatch(wheel(100));
    clock.paint(40);
    expect(engine.getSnapshot().position).toBeLessThan(1);
    expect(clock.pendingFrames).toBe(1);
    engine.dispatch({ type: "motion", enabled: false });
    expect(engine.getSnapshot()).toMatchObject({ position: 1, index: 1, motion: false, phase: "still" });
    expect(clock.pendingFrames).toBe(0);
    clock.paint(400);
    expect(render.frames).toBe(1);
  });

  test.each([-1, 1])("a trackpad follows momentum and settles one project away in direction %i", (direction) => {
    const { clock, engine } = setup();
    engine.jumpTo(1);
    const deltas = [4, 9, 14, 21, 35, 55, 42, 32, 20, 11, 5, 2];
    let travelled = 0;
    for (const delta of deltas) {
      travelled += delta;
      expect(engine.dispatch(wheel(delta * direction))).toBe("handled");
      const snapshot = engine.getSnapshot();
      const position = 1 + (travelled / 400) * direction;
      expect(snapshot).toMatchObject({ phase: "dragging", target: 1 });
      expect(snapshot.position).toBeCloseTo(position, 12);
      expect(snapshot.viewIndex).toBe(projectInView(position));
      clock.paint(12);
    }
    clock.paint(defaultGesturePolicy.quietGapMs - 13);
    expect(engine.getSnapshot()).toMatchObject({ target: 1, phase: "dragging" });
    clock.paint(1);
    expect(engine.getSnapshot()).toMatchObject({ target: 1 + direction, phase: "settling" });
    clock.paint(400);
    expect(engine.getSnapshot()).toMatchObject({
      position: 1 + direction,
      index: 1 + direction,
      viewIndex: 1 + direction,
      phase: "still",
    });
  });

  test.each([false, true])("orders a quiet gap before the next event with an intervening frame %s", (paint) => {
    for (const input of [wheel(100), { type: "key", direction: 1 } as const]) {
      const { clock, engine } = setup();
      engine.dispatch(wheel(40));
      clock.advance(99);
      engine.dispatch(wheel(40));
      expect(engine.getSnapshot().target).toBe(0);
      clock.advance(100);
      if (paint) clock.paint(0);
      expect(engine.dispatch(input)).toBe("handled");
      expect(engine.getSnapshot().target).toBe(2);
    }

    const { clock, engine } = setup();
    for (let sample = 0; sample < 6; sample++) {
      clock.advance(10);
      engine.dispatch(wheel(40));
    }
    clock.advance(100);
    if (paint) clock.paint(0);
    engine.dispatch({ type: "motion", enabled: false });
    expect(engine.getSnapshot()).toMatchObject({ motion: false, phase: "still", position: 1, target: 1 });
  });

  test("a delayed frame samples the settle from the quiet-gap deadline", () => {
    const { clock, engine } = setup();
    engine.dispatch(wheel(40));
    clock.paint(500);
    expect(engine.getSnapshot()).toMatchObject({ position: 1, phase: "still" });
  });

  test("the policy instance can start a notch during a trackpad gesture", () => {
    class CustomPolicy implements GesturePolicy {
      readonly quietGapMs = defaultGesturePolicy.quietGapMs;
      readonly dragDistanceFraction = defaultGesturePolicy.dragDistanceFraction;
      readonly flickMinSpeedPxPerSecond = defaultGesturePolicy.flickMinSpeedPxPerSecond;
      readonly flickMinDistancePx = defaultGesturePolicy.flickMinDistancePx;
      readonly flickMaxReleaseGapMs = defaultGesturePolicy.flickMaxReleaseGapMs;
      private readonly notchDelta = 75;

      classifyWheel(sample: WheelSample, active?: WheelGesture) {
        if (sample.deltaY === this.notchDelta) {
          expect(active).toEqual({ kind: "trackpad", deltaMode: 0, elapsedMs: 15 });
          return "notch";
        }
        return "trackpad";
      }
    }

    const { clock, engine } = setup(new CustomPolicy());
    engine.dispatch(wheel(20));
    clock.advance(15);
    expect(engine.dispatch(wheel(75))).toBe("handled");
    expect(engine.getSnapshot()).toMatchObject({ target: 1, phase: "settling" });
  });

  test("a trackpad whose deltas cancel keeps its target despite floating-point residue", () => {
    const { clock, engine } = setup();
    engine.jumpTo(1);
    for (const deltaY of [1, 2, -3]) {
      engine.dispatch({ type: "wheel", deltaY, deltaMode: 0, unitsPerProject: 10 });
    }
    clock.paint(100);
    expect(engine.getSnapshot()).toMatchObject({ position: 1, target: 1, phase: "still" });
  });

  test.each(["dragging", "settling"])("jumpTo lands during %s", (phase) => {
    const { clock, engine } = setup();
    engine.dispatch({ type: "key", direction: 1 });
    clock.paint(40);
    if (phase === "dragging") {
      engine.dispatch({ type: "pointer-down", id: 1, y: 0, pixelsPerProject: 400 });
      engine.dispatch({ type: "pointer-move", id: 1, y: -80 });
    }
    expect(engine.getSnapshot()).toMatchObject({ target: 1, phase });
    engine.jumpTo(2);
    expect(engine.getSnapshot()).toMatchObject({ position: -1, target: -1, index: -1, viewIndex: 2, phase: "still" });
    expect(clock.pendingFrames).toBe(0);
  });
});

test.each([
  "quietGapMs",
  "dragDistanceFraction",
  "flickMinSpeedPxPerSecond",
  "flickMinDistancePx",
  "flickMaxReleaseGapMs",
] as const)("rejects invalid %s when constructing the engine", (field) => {
  for (const value of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
    expect(() => setup({ ...defaultGesturePolicy, [field]: value })).toThrow(
      new RangeError(`${field} must be finite and positive`),
    );
  }
});

type Step = ScrollerInput | { type: "advance"; ms: number } | { type: "frame" };

const step: fc.Arbitrary<Step> = fc.oneof(
  fc.record({
    type: fc.constant("wheel"),
    deltaMode: fc.constantFrom<WheelSample["deltaMode"]>(0, 0, 0, 1, 2),
    deltaY: fc.integer({ min: -180, max: 180 }),
    unitsPerProject: fc.integer({ min: 100, max: 950 }),
  }),
  fc.record({ type: fc.constant("key"), direction: fc.constantFrom<-1 | 1>(-1, 1) }),
  fc.record({
    type: fc.constant("pointer-down"),
    id: fc.integer({ min: 1, max: 2 }),
    y: fc.integer({ min: -900, max: 900 }),
    pixelsPerProject: fc.integer({ min: 150, max: 950 }),
  }),
  fc.record({
    type: fc.constantFrom("pointer-move", "pointer-up"),
    id: fc.integer({ min: 1, max: 2 }),
    y: fc.integer({ min: -900, max: 900 }),
  }),
  fc.record({ type: fc.constant("pointer-cancel"), id: fc.integer({ min: 1, max: 2 }) }),
  fc.record({ type: fc.constant("motion"), enabled: fc.boolean() }),
  fc.record({ type: fc.constant("layout"), layout: fc.constantFrom("staged", "stacked") }),
  fc.record({ type: fc.constant("advance"), ms: fc.integer({ min: 0, max: 450 }) }),
  fc.constant({ type: "frame" }),
);

const policyForTrace: fc.Arbitrary<GesturePolicy> = fc
  .record({
    quietGapMs: fc.integer({ min: 1, max: 600 }),
    dragDistancePercent: fc.integer({ min: 1, max: 100 }),
    flickMinSpeedPxPerSecond: fc.integer({ min: 1, max: 4000 }),
    flickMinDistancePx: fc.integer({ min: 1, max: 100 }),
    flickMaxReleaseGapMs: fc.integer({ min: 1, max: 200 }),
    classifyWheel: fc.func(fc.constantFrom<"continue" | "notch" | "trackpad">("continue", "notch", "trackpad")),
  })
  .map(({ dragDistancePercent, ...policy }) => ({
    ...policy,
    dragDistanceFraction: dragDistancePercent / 100,
  }));

type Drag =
  | { kind: "pointer"; from: number; id: number; startY: number; height: number; samples: { y: number; at: number }[] }
  | { kind: "trackpad"; from: number; mode: WheelSample["deltaMode"]; lastAt: number; deltas: number[] };

function shown(step: number): number {
  return step - count * Math.floor(step / count);
}

function projectInView(position: number): number {
  const lower = Math.floor(position);
  return shown(position - lower < 0.5 ? lower : lower + 1);
}

function trackpadDistance(drag: Extract<Drag, { kind: "trackpad" }>): number {
  return drag.deltas.reduce((distance, delta) => Math.min(1, Math.max(-1, distance + delta)), 0);
}

function afterTrackpadRelease(previous: ScrollerSnapshot, distance: number): ScrollerSnapshot {
  const direction = Math.abs(distance) > 1e-9 ? Math.sign(distance) : 0;
  const target = previous.target + direction;
  if (previous.motion && target !== previous.position) return { ...previous, target, phase: "settling" };
  return {
    ...previous,
    phase: "still",
    target,
    index: target,
    position: target,
    viewIndex: shown(target),
  };
}

function pointerReleaseDirection(
  drag: Extract<Drag, { kind: "pointer" }>,
  y: number,
  now: number,
  policy: GesturePolicy,
): number {
  const distance = drag.startY - y;
  if (Math.abs(distance) / drag.height >= policy.dragDistanceFraction) return Math.sign(distance);
  const latest = drag.samples.at(-1);
  if (!latest || now - latest.at >= policy.flickMaxReleaseGapMs || Math.abs(distance) < policy.flickMinDistancePx) {
    return 0;
  }
  const prior = drag.samples.findLast((sample) => sample.at < latest.at);
  if (!prior) return 0;
  const speed = ((prior.y - latest.y) / (latest.at - prior.at)) * 1000;
  return Math.abs(speed) >= policy.flickMinSpeedPxPerSecond ? Math.sign(speed) : 0;
}

function assertInvariants(
  previous: ScrollerSnapshot,
  current: ScrollerSnapshot,
  outcome: InputOutcome | undefined,
  drag: Drag | undefined,
): void {
  expect(Number.isInteger(current.index), "InRange").toBe(true);
  expect(Number.isInteger(current.target), "InRange").toBe(true);
  for (const value of [shown(current.index), shown(current.target), current.viewIndex]) {
    expect(value, "InRange").toBeGreaterThanOrEqual(0);
    expect(value, "InRange").toBeLessThan(count);
  }
  expect(Math.abs(current.target - previous.target), "OneStepPerGesture").toBeLessThanOrEqual(1);
  if (outcome === "later-notch") expect(current, "OneStepPerGesture").toEqual(previous);
  if (current.phase === "still") {
    expect(current, "StillShowsIndex").toMatchObject({
      target: current.index,
      position: current.index,
      viewIndex: shown(current.index),
    });
  }
  if (!current.motion) {
    expect(current.position, "NoSettleWithMotionOff").toBe(current.target);
    expect(current.phase, "NoSettleWithMotionOff").not.toBe("settling");
  }
  if (previous.layout === "stacked") expect(current.index, "StackedKeepsIndex").toBe(previous.index);
  expect(current.viewIndex, "PanelShowsView").toBe(projectInView(current.position));
  if (drag) {
    expect(current.phase, "DragStaysNear").toBe("dragging");
    expect(current.position, "DragStaysNear").toBeGreaterThanOrEqual(drag.from - 1);
    expect(current.position, "DragStaysNear").toBeLessThanOrEqual(drag.from + 1);
  } else {
    expect(current.phase, "DragStaysNear").not.toBe("dragging");
  }
  if (outcome === "native") expect(current, "OnlyLaterNotchesDropped").toEqual(previous);
}

function checkTrace(steps: readonly Step[], policy: GesturePolicy): void {
  const { clock, engine } = setup(policy);
  let spin: { direction: Direction; mode: WheelSample["deltaMode"]; at: number; opposite: WheelInput[] } | undefined;
  let drag: Drag | undefined;
  for (const command of steps) {
    const before = engine.getSnapshot();
    const now = clock.now();
    let previous = before;
    if (command.type !== "advance") {
      if (spin && now - spin.at >= policy.quietGapMs) spin = undefined;
      if (drag?.kind === "trackpad" && now - drag.lastAt >= policy.quietGapMs) {
        previous = afterTrackpadRelease(before, trackpadDistance(drag));
        expect(Math.abs(previous.target - before.target), "OneStepPerGesture").toBeLessThanOrEqual(1);
        drag = undefined;
      }
    }
    let expectedTarget = previous.target;
    let expected: InputOutcome | undefined;
    let outcome: InputOutcome | undefined;
    const staged = previous.layout === "staged";
    switch (command.type) {
      case "advance":
        clock.advance(command.ms);
        expect(engine.getSnapshot()).toEqual(before);
        break;
      case "frame":
        clock.paint(0);
        break;
      case "layout": {
        expected = "handled";
        outcome = engine.dispatch(command);
        expect(engine.getSnapshot().layout).toBe(command.layout);
        if (command.layout === "stacked") {
          drag = spin = undefined;
          expect(engine.getSnapshot()).toMatchObject({
            phase: "still",
            position: previous.target,
            index: previous.target,
          });
        }
        break;
      }
      case "motion": {
        expected = "handled";
        outcome = engine.dispatch(command);
        if (previous.motion && !command.enabled) {
          drag = undefined;
          expectedTarget = previous.target;
          expect(engine.getSnapshot()).toMatchObject({ motion: false, phase: "still", index: expectedTarget });
        } else {
          expect(engine.getSnapshot()).toEqual({ ...previous, motion: command.enabled });
        }
        break;
      }
      case "key":
        expected = staged ? "handled" : "native";
        outcome = engine.dispatch(command);
        if (staged) {
          drag = undefined;
          expectedTarget = previous.target + command.direction;
        }
        break;
      case "wheel": {
        expected = "native";
        outcome = engine.dispatch(command);
        if (!staged || command.deltaY === 0) break;
        const { deltaMode, deltaY } = command;
        const direction = deltaY < 0 ? -1 : 1;
        const reverseSpin = spin?.mode === deltaMode && direction !== spin.direction ? spin : undefined;
        const opposite = reverseSpin?.opposite ?? [];
        const active: WheelGesture | undefined = spin
          ? {
              kind: "notch",
              direction: spin.direction,
              deltaMode: spin.mode,
              elapsedMs: now - spin.at,
              oppositeTravel: spin.opposite.reduce((travel, sample) => travel + Math.abs(sample.deltaY), 0),
            }
          : drag?.kind === "trackpad"
            ? { kind: "trackpad", deltaMode: drag.mode, elapsedMs: now - drag.lastAt }
            : undefined;
        const trackpadMomentum = active?.kind === "trackpad" && active.deltaMode === deltaMode;
        const clearNotch = (deltaMode !== 0 || Math.abs(deltaY) >= 53) && !trackpadMomentum;
        const decision =
          policy === defaultGesturePolicy && clearNotch
            ? spin?.direction === direction
              ? "continue"
              : "notch"
            : policy.classifyWheel({ deltaMode, deltaY }, active);
        expected = "handled";
        if (decision === "notch") {
          expectedTarget = previous.target + direction;
          spin = { direction, mode: deltaMode, at: now, opposite: [] };
          drag = undefined;
        } else if (decision === "continue" && spin) {
          spin.at = now;
          spin.mode = deltaMode;
          spin.opposite = reverseSpin ? [...opposite, command] : [];
          expected = "later-notch";
        } else {
          if (decision === "trackpad" || drag?.kind !== "trackpad") {
            drag = {
              kind: "trackpad",
              from: previous.position,
              mode: deltaMode,
              lastAt: now,
              deltas: opposite.map((sample) => sample.deltaY / sample.unitsPerProject),
            };
          }
          spin = undefined;
          expectedTarget = previous.target;
          drag.mode = deltaMode;
          drag.lastAt = now;
          drag.deltas.push(deltaY / command.unitsPerProject);
          const position = previous.motion ? drag.from + trackpadDistance(drag) : previous.target;
          expect(engine.getSnapshot().position, "trackpad live position").toBeCloseTo(position, 12);
        }
        break;
      }
      case "pointer-down":
        expected = staged && drag?.kind !== "pointer" ? "handled" : "native";
        outcome = engine.dispatch(command);
        if (expected === "handled") {
          expectedTarget = previous.target;
          drag = {
            kind: "pointer",
            from: previous.position,
            id: command.id,
            startY: command.y,
            height: command.pixelsPerProject,
            samples: [{ y: command.y, at: now }],
          };
        }
        break;
      case "pointer-move":
      case "pointer-up":
      case "pointer-cancel":
        expected = "native";
        outcome = engine.dispatch(command);
        if (!staged || drag?.kind !== "pointer" || drag.id !== command.id) break;
        expected = "handled";
        if (command.type !== "pointer-cancel" && command.y !== drag.samples.at(-1)?.y) {
          drag.samples.push({ y: command.y, at: now });
        }
        if (command.type === "pointer-move") {
          const distance = (drag.startY - command.y) / drag.height;
          const position = drag.from + Math.min(1, Math.max(-1, distance));
          expect(engine.getSnapshot().position).toBe(previous.motion ? position : previous.target);
        } else {
          if (command.type === "pointer-up") {
            const direction = pointerReleaseDirection(drag, command.y, now, policy);
            expectedTarget = previous.target + direction;
            if (previous.motion && previous.position !== expectedTarget) {
              expect(engine.getSnapshot()).toMatchObject({ phase: "settling", position: previous.position });
            }
          }
          drag = undefined;
        }
        break;
    }
    expect(outcome, "OnlyLaterNotchesDropped").toBe(expected);
    const current = engine.getSnapshot();
    expect(current.target, `WrapIsOneStep: ${command.type} target`).toBe(expectedTarget);
    assertInvariants(previous, current, outcome, drag);
  }
}

type Release = { distancePx: number; travelMs: number; holdMs: number; motion: boolean };

const release: fc.Arbitrary<Release> = fc.record({
  distancePx: fc.integer({ min: -300, max: 300 }),
  travelMs: fc.integer({ min: 1, max: 600 }),
  holdMs: fc.integer({ min: 0, max: 200 }),
  motion: fc.boolean(),
});

function checkRelease(policy: GesturePolicy, { distancePx, travelMs, holdMs, motion }: Release): void {
  const { clock, engine } = setup(policy);
  const height = 400;
  if (motion) {
    engine.dispatch({ type: "key", direction: 1 });
    clock.paint(40);
  } else {
    engine.jumpTo(1);
  }
  engine.dispatch({ type: "motion", enabled: motion });
  engine.dispatch({ type: "pointer-down", id: 1, y: 0, pixelsPerProject: height });
  clock.advance(travelMs);
  engine.dispatch({ type: "pointer-move", id: 1, y: -distancePx });
  clock.advance(holdMs);
  const from = engine.getSnapshot().position;
  engine.dispatch({ type: "pointer-up", id: 1, y: -distancePx });

  const travel = Math.abs(distancePx);
  const wentFarEnough = travel / height >= policy.dragDistanceFraction;
  const flicked =
    holdMs < policy.flickMaxReleaseGapMs &&
    travel >= policy.flickMinDistancePx &&
    (travel / travelMs) * 1000 >= policy.flickMinSpeedPxPerSecond;
  const target = wentFarEnough || flicked ? 1 + Math.sign(distancePx) : 1;
  expect(engine.getSnapshot().target).toBe(target);
  if (motion && from !== target) {
    expect(engine.getSnapshot()).toMatchObject({ phase: "settling", position: from });
    clock.paint(40);
    const snapshot = engine.getSnapshot();
    expect(snapshot.phase).toBe("settling");
    expect(snapshot.position).toBeGreaterThan(Math.min(from, target));
    expect(snapshot.position).toBeLessThan(Math.max(from, target));
    clock.paint(360);
  }
  expect(engine.getSnapshot()).toMatchObject({ phase: "still", position: target, index: target });
}

test("a pointer release after a fractional grab takes a step from the interrupted target", () => {
  checkRelease(defaultGesturePolicy, { distancePx: 220, travelMs: 50, holdMs: 0, motion: true });
});

test("all eleven invariants hold after each step with the default and generated gesture policies", () => {
  fc.assert(
    fc.property(
      fc.array(step, { minLength: 1, maxLength: 160, size: "large" }),
      policyForTrace,
      release,
      (steps, policy, pointer) => {
        checkTrace([wheel(100), { type: "advance", ms: 12 }, wheel(-100), ...steps], defaultGesturePolicy);
        checkTrace(steps, policy);
        checkRelease(defaultGesturePolicy, pointer);
        checkRelease(policy, pointer);
      },
    ),
    { numRuns: 500 },
  );
});
