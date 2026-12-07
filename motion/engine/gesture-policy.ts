export interface WheelSample {
  readonly deltaMode: 0 | 1 | 2;
  readonly deltaY: number;
}

/** The open gesture immediately before the next sample. Opposite travel uses deltaMode units. */
export type WheelGesture = {
  readonly deltaMode: WheelSample["deltaMode"];
  readonly elapsedMs: number;
} & (
  | { readonly kind: "notch"; readonly direction: -1 | 1; readonly oppositeTravel: number }
  | { readonly kind: "trackpad" }
);

export interface GesturePolicy {
  /** Chooses whether to continue the open gesture or start a notch or trackpad gesture. A continuation without an open gesture starts a trackpad gesture. */
  readonly classifyWheel: (sample: WheelSample, active?: WheelGesture) => "continue" | "notch" | "trackpad";
  readonly quietGapMs: number;
  readonly dragDistanceFraction: number;
  readonly flickMinSpeedPxPerSecond: number;
  readonly flickMinDistancePx: number;
  readonly flickMaxReleaseGapMs: number;
}

const pixelNotchThreshold = 53;

export const defaultGesturePolicy: GesturePolicy = Object.freeze({
  classifyWheel: ({ deltaMode, deltaY }: WheelSample, active?: WheelGesture) => {
    const notch = deltaMode !== 0 || Math.abs(deltaY) >= pixelNotchThreshold;
    if (active?.kind === "trackpad" && active.deltaMode === deltaMode) return "continue";
    if (active?.kind === "notch") {
      const sameDirection = Math.sign(deltaY) === active.direction;
      if (notch && sameDirection) return "continue";
      if (!notch && active.deltaMode === deltaMode) {
        const belowReverseThreshold = active.oppositeTravel + Math.abs(deltaY) < pixelNotchThreshold;
        return sameDirection || belowReverseThreshold ? "continue" : "trackpad";
      }
    }
    return notch ? "notch" : "trackpad";
  },
  quietGapMs: 100,
  dragDistanceFraction: 0.5,
  flickMinSpeedPxPerSecond: 50,
  flickMinDistancePx: 8,
  flickMaxReleaseGapMs: 80,
});
