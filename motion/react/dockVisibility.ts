export interface DockLayout {
  /** The dock fits this viewport; when false it is marked unavailable and hidden. */
  readonly fits: boolean;
  /** The height in pixels of whatever sticks over the page. */
  readonly inset: number;
  /** The dock may show only once this element's bottom has passed under the inset. */
  readonly after: Element;
  /** The dock hides once this element's top reaches the viewport's bottom edge. */
  readonly before: Element;
  /** When given, the dock waits until this element's bottom clears the dock's top edge. */
  readonly cue?: Element | undefined;
  /** Regions whose items the dock must not cover; a region's items are checked only while the region overlaps it. */
  readonly avoid: ReadonlyArray<{ readonly region: Element; readonly items: readonly Element[] }>;
}

/** Marks the dock available or not now, and returns the per-frame visibility check when it is. */
export function dockVisibility(dock: HTMLElement, layout: DockLayout): (() => void) | undefined {
  dock.toggleAttribute("data-available", layout.fits);
  if (!layout.fits) {
    dock.removeAttribute("data-visible");
    return;
  }
  const space = dock.getBoundingClientRect();
  function overlaps(element: Element) {
    const rect = element.getBoundingClientRect();
    return (
      rect.bottom > space.top - 8 &&
      rect.top < space.bottom + 8 &&
      rect.left < space.right + 8 &&
      rect.right > space.left - 8
    );
  }
  return () => {
    const visible =
      layout.after.getBoundingClientRect().bottom <= layout.inset + 1 &&
      layout.before.getBoundingClientRect().top >= innerHeight &&
      (!layout.cue || layout.cue.getBoundingClientRect().bottom <= space.top - 8) &&
      !layout.avoid.some(({ region, items }) => overlaps(region) && items.some(overlaps));
    dock.toggleAttribute("data-visible", visible);
  };
}
