/** The root font size in pixels, read fresh so text zoom counts. */
export function rootRem(): number {
  return Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
}

/**
 * Calls `measure` now and again after every resize of `observed` or the window, page show, or change in a watched
 * media query, and runs the updates the last measure returned now and on every scroll. All triggers share one pending
 * animation frame. Returns a function that stops listening and cancels the pending frame.
 */
export function followFrames(
  observed: Element,
  measure: () => ReadonlyArray<() => void>,
  watched: readonly MediaQueryList[] = [],
): () => void {
  const events = new AbortController();
  const options = { passive: true, signal: events.signal };
  let frame = 0;
  let dirty = true;
  let updates: ReadonlyArray<() => void> = [];

  function render() {
    frame = 0;
    if (dirty) {
      dirty = false;
      updates = measure();
    }
    for (const update of updates) update();
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(render);
  }

  function resize() {
    dirty = true;
    schedule();
  }

  render();
  const observer = new ResizeObserver(resize);
  observer.observe(observed);
  window.addEventListener("scroll", schedule, options);
  window.addEventListener("resize", resize, options);
  window.addEventListener("pageshow", resize, options);
  for (const media of watched) media.addEventListener("change", resize, options);
  return () => {
    events.abort();
    observer.disconnect();
    cancelAnimationFrame(frame);
  };
}
