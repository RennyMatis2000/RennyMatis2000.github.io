/** Marks HTML before paint and reveals the stacked layout on document completion or after 500 ms. */
export const prePaintScript = `(function () {
  var html = document.documentElement;
  function revealStacked() {
    if (!html.dataset.layout) html.dataset.layout = "stacked";
  }
  setTimeout(revealStacked, 500);
  document.addEventListener("DOMContentLoaded", revealStacked, { once: true });
  html.classList.add("js");
})();`;

/** Renders the pre-paint script inline, for the root layout's head. */
export function PrePaint() {
  return <script dangerouslySetInnerHTML={{ __html: prePaintScript }} />;
}
