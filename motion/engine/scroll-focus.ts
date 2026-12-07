/** How a tick's length grows as the scroll position nears it: `peak` at the tick, back to 1 at `reach` away. */
export type TickShape = { readonly peak: number; readonly reach: number };

/** How a project image shrinks and fades as it moves away from the focus line, down to the floors at one project away. */
export type Emphasis = { readonly scale: number; readonly opacity: number };

export const defaultTickShape: TickShape = Object.freeze({ peak: 2.6, reach: 0.9 });

const restingEmphasis: Emphasis = Object.freeze({ scale: 0.92, opacity: 0.5 });

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

/**
 * The scroll position in projects: `i` when the focus line crosses the centre of project `i`, moving linearly between
 * neighbouring centres and held at the first and last project beyond them. Centres are read top to bottom, so they
 * must not decrease; an empty list gives 0.
 */
export function projectPosition(centres: readonly number[], focus: number): number {
  const first = centres[0];
  if (first === undefined || focus <= first) return 0;
  for (let index = 1; index < centres.length; index += 1) {
    const top = centres[index - 1] ?? first;
    const bottom = centres[index] ?? top;
    if (focus < bottom) return index - 1 + (bottom > top ? (focus - top) / (bottom - top) : 1);
  }
  return centres.length - 1;
}

/** The project a position shows: the nearest whole project, kept inside the list. */
export function nearestProject(position: number, count: number): number {
  if (count <= 0 || !Number.isFinite(position)) return 0;
  return clamp(Math.round(position), 0, count - 1);
}

/** The length multiplier for a tick at `at` while the scroll position is `position`, from `peak` down to 1. */
export function tickScale(position: number, at: number, shape: TickShape = defaultTickShape): number {
  const closeness = 1 - Math.abs(position - at) / shape.reach;
  if (!(closeness > 0)) return 1;
  return 1 + (shape.peak - 1) * closeness * closeness;
}

/** The scale and opacity of a project image `distance` projects from the focus line. */
export function emphasis(distance: number, floor: Emphasis = restingEmphasis): Emphasis {
  const away = Number.isFinite(distance) ? clamp(Math.abs(distance), 0, 1) : 1;
  const eased = away * away * (3 - 2 * away);
  return {
    scale: 1 - (1 - floor.scale) * eased,
    opacity: 1 - (1 - floor.opacity) * eased,
  };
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
