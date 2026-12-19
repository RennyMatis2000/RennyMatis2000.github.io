/**
 * Pure geometry and timing for the Projects row. A position is a fractional project index: 2 means the third project
 * sits in the middle, 2.5 means the row is halfway through the hop to the fourth. The row loops, so every offset is
 * folded into the half-open range [-count / 2, count / 2).
 */

export const hopDuration = 380;

/** The swipe distance in CSS pixels after which one drag or swipe hops one project. */
export const dragThreshold = 36;

/** The sideways wheel distance after which one trackpad flick hops one project. */
export const wheelThreshold = 25;

/** How long the wheel must rest before another flick can hop, in milliseconds. */
export const wheelRest = 180;

const depth = { pitch: 424, push: 140, turn: 22, scale: 0.84, side: 0.62, far: 0.18 } as const;

/** The signed distance from `position` to project `index`, the short way round the loop. */
export function loopOffset(index: number, position: number, count: number): number {
  const d = (((index - position) % count) + count) % count;
  return d >= count / 2 ? d - count : d;
}

/** The nearest whole position that shows `index` in the middle, reached the short way round from `from`. */
export function nearestPosition(index: number, from: number, count: number): number {
  return Math.round(from) + Math.round(loopOffset(index, Math.round(from), count));
}

/** The project index a whole or fractional position shows in the middle. */
export function indexAt(position: number, count: number): number {
  return ((Math.round(position) % count) + count) % count;
}

/** Ease-out with a slight settle past the target, so each hop lands with a small bounce back. */
export function settle(progress: number): number {
  const c1 = 1.1;
  const c3 = c1 + 1;
  const k = Math.min(1, Math.max(0, progress)) - 1;
  return 1 + c3 * k ** 3 + c1 * k ** 2;
}

export type SlideLook = { readonly transform: string; readonly opacity: number; readonly layer: number };

/** How far apart a row with depth spaces its cards across `rowWidth` pixels, so the cards beyond the neighbours show. */
export function depthPitch(rowWidth: number): number {
  return Math.min(depth.pitch, rowWidth * 0.225);
}

/**
 * How a card `offset` projects from the middle looks. Flat rows slide cards sideways by `pitch` pixels. Rows with depth
 * centre the current card and turn, shrink, set back and fade its neighbours, fading the ones beyond further still; they
 * space cards by `pitch` when it is measured and by the widest spacing otherwise.
 */
export function slideLook(offset: number, withDepth: boolean, pitch: number): SlideLook {
  const away = Math.abs(offset);
  if (!withDepth) {
    return { transform: `translateX(${(offset * pitch).toFixed(2)}px)`, opacity: 1, layer: 0 };
  }
  const near = Math.min(away, 1);
  const beyond = Math.max(0, Math.min(away, 2) - 1);
  const turn = -Math.max(-1, Math.min(1, offset)) * depth.turn;
  const scale = 1 - near * (1 - depth.scale) - beyond * 0.08;
  const opacity = away <= 1 ? 1 - away * (1 - depth.side) : depth.side - beyond * (depth.side - depth.far);
  const spacing = pitch > 0 ? pitch : depth.pitch;
  const transform =
    `translateX(${(offset * spacing).toFixed(2)}px) translateZ(${(-Math.min(away, 2) * depth.push).toFixed(1)}px) ` +
    `rotateY(${turn.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
  return { transform, opacity: Number(opacity.toFixed(3)), layer: 10 - Math.round(away * 2) };
}

/** A note under the row shows fully while its project is in the middle and is gone halfway to the next one. */
export function noteOpacity(offset: number): number {
  return Math.max(0, 1 - Math.abs(offset) * 2);
}
