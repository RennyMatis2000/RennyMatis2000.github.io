export function startFitCheck(): void {
  const root = document.documentElement;
  const panel = document.querySelector("[data-fit-panel]");
  const probe = document.querySelector("[data-fit-probe]");
  const page = document.querySelector("main");
  if (panel === null || probe === null) return;

  let textSize: number;
  const check = (): void => {
    root.dataset.fitCheck = "";
    const fits =
      getComputedStyle(panel).position === "fixed" &&
      Array.from(document.querySelectorAll("[data-fit-region]")).every(
        (region) => region.scrollWidth <= region.clientWidth && region.scrollHeight <= region.clientHeight,
      );
    const layout = fits ? "staged" : "stacked";
    if (root.dataset.layout !== layout) root.dataset.layout = layout;
    delete root.dataset.fitCheck;
    textSize = probe.getBoundingClientRect().width;
  };

  check();
  window.addEventListener("load", check, { once: true });
  window.addEventListener("resize", check);
  void document.fonts?.ready.then(check);
  if (page !== null) new MutationObserver(check).observe(page, { childList: true });
  new MutationObserver(check).observe(panel, { attributeFilter: ["data-collapsed"] });
  new ResizeObserver(() => {
    if (probe.getBoundingClientRect().width !== textSize) check();
  }).observe(probe);
}
