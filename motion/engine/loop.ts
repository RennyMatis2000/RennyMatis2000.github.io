/**
 * How far, in projects, the nearest copy of item `index` sits from `position` on a loop of `count` items: 0 when it is
 * in view, 1 when it is next, -1 when it has just gone. The result stays within half a loop either way.
 */
export function lapOffset(index: number, position: number, count: number): number {
  if (!(count > 0)) return index - position;
  return index + Math.round((position - index) / count) * count - position;
}

/** `position` brought onto the first lap: from 0 up to, but not including, `count`. */
export function wrapPosition(position: number, count: number): number {
  if (!(count > 0)) return 0;
  return ((position % count) + count) % count;
}
