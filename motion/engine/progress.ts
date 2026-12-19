/** Distance travelled since the panel reached its sticky inset, normalised to the available travel. */
export function pinProgress(top: number, inset: number, travel: number): number {
  return travel > 0 ? Math.min(1, Math.max(0, (inset - top) / travel)) : 0;
}

/** Equal scroll intervals, with the final step held through the release point. */
export function stepIndex(progress: number, count: number): number {
  return Math.max(0, Math.min(count - 1, Math.floor(progress * count)));
}
