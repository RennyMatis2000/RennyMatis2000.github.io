/**
 * When the cover and the Projects opening can share one pinned ink-wash scene. The CSS modules for the Intro and the
 * Projects section scope their paired rules to the attribute this gate sets.
 */
export const coverPageQuery =
  "screen and (width >= 75rem) and (height >= 44em) and (forced-colors: none) and (prefers-reduced-motion: no-preference)";

/** How the drawing's uncropped picture is sized at rest, and how it scales and shifts to end on the wash's crop. */
export type CoverGeometry = { readonly sourceWidth: number; readonly scale: number; readonly shift: number };

/**
 * The drawing at rest covers a `width` x `artHeight` frame; the wash covers `width` x `height`. Both crop the same
 * `ratio` picture around 66% across and 76% down, so one uniform scale about that point plus a vertical shift turns
 * the first crop into the second.
 */
export function coverGeometry(width: number, artHeight: number, height: number, ratio: number): CoverGeometry {
  const sourceWidth = Math.max(width, artHeight * ratio);
  const targetWidth = Math.max(width, height * ratio);
  return { sourceWidth, scale: targetWidth / sourceWidth, shift: (height - artHeight) * 0.76 };
}

/** Which picture the pinned scene shows: the cover's drawing, or the bare ink wash behind Projects. */
export type CoverScene = "intro" | "projects";

/** The smallest step away from the end a scene belongs to that switches the scene. */
export const crossingStep = 16;

/**
 * The scene to show at `y` on a crossing `end` pixels long, given the scene shown and the furthest point the page
 * reached towards that scene's own end since it switched (`extreme`). A step of `crossingStep` back the other way, or
 * reaching the far end, switches it; positions past either end count as that end.
 */
export function trackScene(
  scene: CoverScene,
  y: number,
  extreme: number,
  end: number,
): { readonly scene: CoverScene; readonly extreme: number } {
  if (scene === "intro") {
    const lowest = Math.max(0, Math.min(extreme, y));
    if (y >= end - 1 || y - lowest >= crossingStep) return { scene: "projects", extreme: y };
    return { scene, extreme: lowest };
  }
  const highest = Math.min(end, Math.max(extreme, y));
  if (y <= 1 || (y < end && highest - y >= crossingStep)) return { scene: "intro", extreme: y };
  return { scene, extreme: highest };
}

/**
 * Where the page should come to rest when the reader stops part-way across: the end the scene already shows, the
 * cover (0) or Projects (`end`). A page outside the crossing, or within one step of that end, is left where it is.
 */
export function restingPoint(scene: CoverScene, y: number, end: number): number | undefined {
  if (end <= 0 || y <= 1 || y >= end - 1) return undefined;
  if (scene === "intro") return y < crossingStep ? undefined : 0;
  return end - y < crossingStep ? undefined : end;
}
