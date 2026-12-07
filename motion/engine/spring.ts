const settleMs = 400;
const ratePerMs = 0.025;

/** Samples a critically damped spring released from rest. */
export function springPosition(from: number, target: number, elapsedMs: number): number {
  if (elapsedMs >= settleMs) return target;
  const time = ratePerMs * Math.max(0, elapsedMs);
  const progress = Math.max(0, 1 - (1 + time) * Math.exp(-time));
  return from + (target - from) * progress;
}
