function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

/**
 * The item in view: the index of the last item whose top has reached the focus line, with `tops` and `focus` measured
 * on the same axis, or `undefined` while the focus line is above every item, as it always is for an empty list.
 */
export function currentItem(tops: readonly number[], focus: number): number | undefined {
  let current: number | undefined;
  for (const [index, top] of tops.entries()) if (top <= focus) current = index;
  return current;
}

/**
 * Where the focus line sits, measured from the top of a viewport `viewport` tall: halfway down, except that it slides
 * to the very top as the page reaches its start and to the very bottom as it reaches its end, so the first and last
 * projects are always reachable. On a page shorter than two half-screens of scrolling, it sweeps the viewport evenly.
 */
export function focusLine(scrollTop: number, viewport: number, maxScroll: number): number {
  if (!(viewport > 0)) return 0;
  if (!(maxScroll > 0)) return viewport / 2;
  const scrolled = clamp(scrollTop, 0, maxScroll);
  if (maxScroll <= viewport) return (scrolled / maxScroll) * viewport;
  const half = viewport / 2;
  const remaining = maxScroll - scrolled;
  if (scrolled < half) return scrolled;
  if (remaining < half) return viewport - remaining;
  return half;
}
