import type { Clock } from "./clock";
import { defaultGesturePolicy, type GesturePolicy, type WheelGesture, type WheelSample } from "./gesture-policy";
import { springPosition } from "./spring";

export type Layout = "staged" | "stacked";
export type Direction = -1 | 1;

export interface WheelInput extends WheelSample {
  readonly type: "wheel";
  /** Length of a project in the units of deltaY. For pixel input, pass its height in CSS pixels. */
  readonly unitsPerProject: number;
}

type PointerDown = {
  readonly type: "pointer-down";
  readonly id: number;
  readonly y: number;
  readonly pixelsPerProject: number;
};

type PointerInput =
  | PointerDown
  | { readonly type: "pointer-move" | "pointer-up"; readonly id: number; readonly y: number }
  | { readonly type: "pointer-cancel"; readonly id: number };

export type ScrollerInput =
  | WheelInput
  | PointerInput
  | { readonly type: "key"; readonly direction: Direction }
  | { readonly type: "layout"; readonly layout: Layout }
  | { readonly type: "motion"; readonly enabled: boolean };

/** A later notch is consumed by the scroller. Native input is left to the page. */
export type InputOutcome = "handled" | "later-notch" | "native";

/** Position, target and last settled index count steps across laps. The view index identifies the displayed project. */
export interface ScrollerSnapshot {
  readonly phase: "still" | "dragging" | "settling";
  readonly position: number;
  readonly target: number;
  readonly index: number;
  readonly viewIndex: number;
  readonly layout: Layout;
  readonly motion: boolean;
}

export interface ScrollerOptions {
  readonly clock: Clock;
  readonly count: number;
  readonly layout: Layout;
  readonly motion: boolean;
  readonly policy?: GesturePolicy;
  readonly onFrame?: (snapshot: ScrollerSnapshot) => void;
}

export interface Scroller {
  dispatch(input: ScrollerInput): InputOutcome;
  getSnapshot(): ScrollerSnapshot;
  /** In staged layout, lands on the occurrence of the project nearest the live position. */
  jumpTo(index: number): void;
  dispose(): void;
}

type PointerSample = { y: number; at: number };

type PointerDrag = {
  kind: "pointer";
  from: number;
  id: number;
  startY: number;
  pixelsPerProject: number;
  latest: PointerSample;
  previous: PointerSample;
};

type TrackpadDrag = {
  kind: "trackpad";
  from: number;
  deltaMode: WheelSample["deltaMode"];
  distance: number;
  lastAt: number;
};

type Movement = { kind: "still" } | { kind: "settling"; from: number; at: number } | PointerDrag | TrackpadDrag;
type Spin = {
  direction: Direction;
  deltaMode: WheelSample["deltaMode"];
  lastAt: number;
  oppositeTravel: number;
  oppositeDistance: number;
};
const neutralTrackpadDistance = 1e-9;
const positivePolicyFields = [
  "quietGapMs",
  "dragDistanceFraction",
  "flickMinSpeedPxPerSecond",
  "flickMinDistancePx",
  "flickMaxReleaseGapMs",
] as const;

function clamp(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(high, value));
}

function dragDirection(drag: PointerDrag, now: number, policy: GesturePolicy): number {
  const distance = drag.startY - drag.latest.y;
  if (Math.abs(distance / drag.pixelsPerProject) >= policy.dragDistanceFraction) return Math.sign(distance);

  const elapsed = drag.latest.at - drag.previous.at;
  const speed = elapsed > 0 ? ((drag.previous.y - drag.latest.y) / elapsed) * 1000 : 0;
  const flicked =
    Math.abs(distance) >= policy.flickMinDistancePx &&
    now - drag.latest.at < policy.flickMaxReleaseGapMs &&
    Math.abs(speed) >= policy.flickMinSpeedPxPerSecond;
  return flicked ? Math.sign(speed) : 0;
}

function samplePointer(drag: PointerDrag, y: number, now: number): void {
  if (drag.latest.y === y) return;
  if (now > drag.latest.at) drag.previous = drag.latest;
  drag.latest = { y, at: now };
}

class StepMachine implements Scroller {
  private readonly clock: Clock;
  private readonly count: number;
  private readonly policy: GesturePolicy;
  private readonly onFrame: ScrollerOptions["onFrame"];
  private layout: Layout;
  private motion: boolean;
  private position = 0;
  private index = 0;
  private target = 0;
  private movement: Movement = { kind: "still" };
  private spin: Spin | undefined;
  private cancelFrame: (() => void) | undefined;
  private disposed = false;

  constructor({ clock, count, policy = defaultGesturePolicy, layout, motion, onFrame }: ScrollerOptions) {
    if (!Number.isSafeInteger(count) || count < 1) throw new RangeError("Expected at least one project");
    for (const field of positivePolicyFields) {
      const value = policy[field];
      if (!Number.isFinite(value) || value <= 0) throw new RangeError(`${field} must be finite and positive`);
    }
    this.clock = clock;
    this.count = count;
    this.policy = policy;
    this.layout = layout;
    this.motion = motion;
    this.onFrame = onFrame;
  }

  getSnapshot(): ScrollerSnapshot {
    const kind = this.movement.kind;
    const remainder = Math.round(this.position) % this.count;
    const viewIndex = remainder < 0 ? remainder + this.count : Math.abs(remainder);
    return {
      phase: kind === "pointer" || kind === "trackpad" ? "dragging" : kind,
      position: this.position,
      target: this.target,
      index: this.index,
      viewIndex,
      layout: this.layout,
      motion: this.motion,
    };
  }

  dispatch(input: ScrollerInput): InputOutcome {
    if (this.disposed) return "native";
    const now = this.clock.now();
    this.expireWheelGesture(now);
    const outcome = this.apply(input, now);
    this.syncFrame();
    return outcome;
  }

  jumpTo(index: number): void {
    if (this.disposed) return;
    this.expireWheelGesture(this.clock.now());
    if (this.layout === "staged" && Number.isInteger(index)) {
      const project = clamp(index, 0, this.count - 1);
      const lap = Math.round((this.position - project) / this.count);
      this.stopAt(project + lap * this.count);
      this.spin = undefined;
    }
    this.syncFrame();
  }

  dispose(): void {
    this.disposed = true;
    this.syncFrame();
  }

  private apply(input: ScrollerInput, now: number): InputOutcome {
    if (input.type === "layout") {
      this.layout = input.layout;
      if (this.layout === "stacked") {
        this.stopAt(this.target);
        this.spin = undefined;
      }
      return "handled";
    }
    if (input.type === "motion") {
      if (this.motion && !input.enabled) this.stopAt(this.target);
      this.motion = input.enabled;
      return "handled";
    }
    if (this.layout === "stacked") return "native";

    if (input.type === "wheel") return this.wheel(input, now);
    if (input.type === "key") {
      this.moveBy(input.direction, now);
      return "handled";
    }
    return this.pointer(input, now);
  }

  private wheel(input: WheelInput, now: number): InputOutcome {
    const { deltaMode, deltaY, unitsPerProject } = input;
    if (!Number.isFinite(deltaY) || deltaY === 0 || !Number.isFinite(unitsPerProject) || unitsPerProject <= 0) {
      return "native";
    }

    const previous = this.movement;
    const spin = this.spin;
    const direction = deltaY > 0 ? 1 : -1;
    const opposingSpin = spin?.deltaMode === deltaMode && direction !== spin.direction ? spin : undefined;
    const distance = deltaY / unitsPerProject;
    const active: WheelGesture | undefined = spin
      ? {
          kind: "notch",
          direction: spin.direction,
          deltaMode: spin.deltaMode,
          elapsedMs: now - spin.lastAt,
          oppositeTravel: spin.oppositeTravel,
        }
      : previous.kind === "trackpad"
        ? { kind: "trackpad", deltaMode: previous.deltaMode, elapsedMs: now - previous.lastAt }
        : undefined;
    const decision = this.policy.classifyWheel({ deltaMode, deltaY }, active);

    if (decision === "continue" && spin) {
      spin.oppositeTravel = opposingSpin ? spin.oppositeTravel + Math.abs(deltaY) : 0;
      spin.oppositeDistance = opposingSpin ? clamp(spin.oppositeDistance + distance, -1, 1) : 0;
      spin.deltaMode = deltaMode;
      spin.lastAt = now;
      return "later-notch";
    }
    if (decision !== "notch") {
      const drag: TrackpadDrag =
        decision === "continue" && previous.kind === "trackpad"
          ? previous
          : {
              kind: "trackpad",
              from: this.position,
              deltaMode,
              distance: opposingSpin?.oppositeDistance ?? 0,
              lastAt: now,
            };
      drag.distance = clamp(drag.distance + distance, -1, 1);
      drag.deltaMode = deltaMode;
      drag.lastAt = now;
      this.follow(drag.from, drag.distance);
      this.movement = drag;
      this.spin = undefined;
      return "handled";
    }

    this.spin = { direction, deltaMode, lastAt: now, oppositeTravel: 0, oppositeDistance: 0 };
    this.moveBy(direction, now);
    return "handled";
  }

  private pointer(input: PointerInput, now: number): InputOutcome {
    const drag = this.movement;
    if (input.type === "pointer-down") {
      if (
        drag.kind === "pointer" ||
        !Number.isFinite(input.y) ||
        !Number.isFinite(input.pixelsPerProject) ||
        input.pixelsPerProject <= 0
      ) {
        return "native";
      }
      const sample = { y: input.y, at: now };
      this.movement = {
        kind: "pointer",
        from: this.position,
        id: input.id,
        startY: input.y,
        pixelsPerProject: input.pixelsPerProject,
        latest: sample,
        previous: sample,
      };
      return "handled";
    }
    if (drag.kind !== "pointer" || drag.id !== input.id) return "native";
    if (input.type === "pointer-cancel") {
      this.moveBy(0, now);
    } else if (Number.isFinite(input.y)) {
      samplePointer(drag, input.y, now);
      if (input.type === "pointer-up") this.moveBy(dragDirection(drag, now, this.policy), now);
      else this.follow(drag.from, (drag.startY - input.y) / drag.pixelsPerProject);
    } else {
      return "native";
    }
    return "handled";
  }

  private follow(from: number, distance: number): void {
    if (this.motion) this.position = from + clamp(distance, -1, 1);
  }

  private stopAt(index: number): void {
    this.movement = { kind: "still" };
    this.position = this.target = this.index = index;
  }

  private moveBy(direction: number, now: number): void {
    const target = this.target + direction;
    if (!this.motion || this.position === target) {
      this.stopAt(target);
    } else {
      this.target = target;
      this.movement = { kind: "settling", from: this.position, at: now };
    }
  }

  private expireWheelGesture(now: number): void {
    if (this.spin && now >= this.spin.lastAt + this.policy.quietGapMs) this.spin = undefined;
    const drag = this.movement;
    if (drag.kind !== "trackpad") return;
    const deadline = drag.lastAt + this.policy.quietGapMs;
    if (now < deadline) return;
    const direction = Math.abs(drag.distance) <= neutralTrackpadDistance ? 0 : Math.sign(drag.distance);
    this.moveBy(direction, deadline);
  }

  private syncFrame(): void {
    const needsFrame = !this.disposed && this.movement.kind !== "still" && this.movement.kind !== "pointer";
    if (!needsFrame) {
      this.cancelFrame?.();
      this.cancelFrame = undefined;
    } else {
      this.cancelFrame ??= this.clock.frame((now) => this.frame(now));
    }
  }

  private frame(now: number): void {
    this.cancelFrame = undefined;
    if (this.disposed) return;
    const before = this.movement;
    const lastPosition = this.position;
    this.expireWheelGesture(now);
    const movement = this.movement;
    if (movement.kind === "settling") {
      this.position = springPosition(movement.from, this.target, now - movement.at);
      if (this.position === this.target) this.stopAt(this.target);
    }
    this.syncFrame();
    if (before !== this.movement || lastPosition !== this.position) this.onFrame?.(this.getSnapshot());
  }
}

export function createScroller(options: ScrollerOptions): Scroller {
  return new StepMachine(options);
}
