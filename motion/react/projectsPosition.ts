const property = "--projects-position";

/**
 * Publishes how far the home page has scrolled through its projects as the root CSS custom property
 * `--projects-position`, a fractional project index where 1.5 is halfway from the second project to the third, so any
 * part of the page can follow it in CSS. `undefined` removes it.
 */
export function publishProjectsPosition(position: number | undefined): void {
  const root = document.documentElement.style;
  if (position === undefined) root.removeProperty(property);
  else root.setProperty(property, position.toFixed(4));
}
