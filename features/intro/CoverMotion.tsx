"use client";

import { useLayoutEffect } from "react";
import { coverGeometry, coverPageQuery, crossingStep, restingPoint, trackScene, type CoverScene } from "./coverMove";

const inputGap = 80;
const touchGap = 100;
const stillMoving = 50;
const longestWait = 800;
const coverProperties = ["distance", "height", "width", "source-width", "scale", "shift"] as const;
const crossingKeys = new Set(["ArrowDown", "ArrowUp", "PageDown", "PageUp", " "]);
const upKeys = new Set(["ArrowUp", "PageUp"]);

function connectCover(
  grid: HTMLElement,
  projects: HTMLElement,
  art: HTMLImageElement,
  wash: HTMLImageElement,
  stage: HTMLElement,
) {
  const root = document.documentElement;
  const query = matchMedia(coverPageQuery);
  const controller = new AbortController();
  const options = { passive: true, signal: controller.signal };

  let end = 0;
  let deferUntil = 0;
  let previous = scrollY;
  let heading = 0;
  let lastScroll = 0;
  let origin = scrollY;
  let travel = 0;
  let inputHeading = 0;
  let pending = false;
  let pendingSince = 0;
  let assisting = false;
  let byTouch = false;
  let touching = false;
  let timer = 0;
  let decoded = false;
  let generation = 0;
  let frame = 0;
  let scene: CoverScene | undefined;
  let extreme = scrollY;

  function cancel() {
    window.clearTimeout(timer);
    pending = false;
  }

  function show(next: CoverScene, animate: boolean) {
    if (next === scene) return;
    root.toggleAttribute("data-cover-animate", animate);
    root.dataset.coverScene = next;
    scene = next;
  }

  function disable() {
    cancel();
    end = 0;
    deferUntil = 0;
    scene = undefined;
    delete root.dataset.coverPaired;
    delete root.dataset.coverAnimate;
    delete root.dataset.coverScene;
  }

  function layout() {
    const pin = Number.parseFloat(getComputedStyle(projects).scrollMarginTop) || 0;
    const height = root.clientHeight - pin;
    const distance = projects.getBoundingClientRect().top + scrollY - pin;
    const artHeight = art.closest("picture")?.getBoundingClientRect().height ?? 0;
    const wide = getComputedStyle(grid).getPropertyValue("--cover-motion").trim() === "1";
    if (
      !decoded ||
      !query.matches ||
      !wide ||
      artHeight <= 0 ||
      Math.abs(distance - height) > 2 ||
      Math.abs(stage.getBoundingClientRect().height - height) > 2 ||
      grid.getBoundingClientRect().height > height + 2
    ) {
      disable();
      return;
    }
    const y = scrollY;
    if (!("coverPaired" in root.dataset) && y > 2 && y < distance - 2) {
      cancel();
      end = 0;
      deferUntil = distance;
      return;
    }
    const width = root.clientWidth;
    const { sourceWidth, scale, shift } = coverGeometry(width, artHeight, height, art.naturalWidth / art.naturalHeight);
    const values: Record<(typeof coverProperties)[number], string> = {
      distance: `${distance}px`,
      height: `${height}px`,
      width: `${width}px`,
      "source-width": `${sourceWidth}px`,
      scale: String(scale),
      shift: `${shift}px`,
    };
    if (coverProperties.some((name) => root.style.getPropertyValue(`--cover-${name}`) !== values[name])) {
      root.removeAttribute("data-cover-animate");
      for (const name of coverProperties) root.style.setProperty(`--cover-${name}`, values[name]);
    }
    end = distance;
    deferUntil = 0;
    previous = y;
    extreme = y;
    root.dataset.coverPaired = "";
    show(y >= end / 2 ? "projects" : "intro", false);
  }

  function scheduleLayout() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(layout);
  }

  function fetchWash() {
    if (query.matches) wash.setAttribute("loading", "eager");
    scheduleLayout();
  }

  async function prepare() {
    const mine = ++generation;
    try {
      await Promise.all([art.decode(), wash.decode(), document.fonts.ready]);
      if (mine !== generation || controller.signal.aborted) return;
      decoded = true;
      scheduleLayout();
    } catch {
      if (mine !== generation || controller.signal.aborted) return;
      decoded = false;
      disable();
    }
  }

  function settle() {
    window.clearTimeout(timer);
    if (!end || !pending || touching || !scene) return;
    const y = scrollY;
    follow(y);
    const now = performance.now();
    const waiting = now - pendingSince < longestWait;
    const reach = Math.sign(travel) * Math.min(Math.abs(travel), crossingStep);
    const destination = Math.min(Math.max(origin + reach, 0), root.scrollHeight - root.clientHeight);
    if (waiting && (destination - y) * Math.sign(travel) > 0.5) {
      timer = window.setTimeout(settle, inputGap);
      return;
    }
    const target = restingPoint(scene, y, end);
    if (target === undefined) {
      pending = false;
      return;
    }
    const movingAway = now - lastScroll < stillMoving && (target - y) * heading < 0;
    if (waiting && (movingAway || (target - y) * inputHeading < 0)) {
      timer = window.setTimeout(settle, inputGap);
      return;
    }
    pending = false;
    assisting = true;
    window.scrollTo({ top: target, behavior: "smooth" });
  }

  function request(touch: boolean, distance = 0) {
    if (!end) return;
    assisting = false;
    byTouch = touch;
    if (!pending) {
      pendingSince = performance.now();
      origin = previous;
      travel = 0;
    }
    travel += distance;
    inputHeading = Math.sign(distance);
    pending = true;
    window.clearTimeout(timer);
    if (!touching) timer = window.setTimeout(settle, touch ? touchGap : inputGap);
  }

  function follow(y: number) {
    const delta = y - previous;
    previous = y;
    if (!end || !delta || !scene) return;
    if (!assisting) heading = Math.sign(delta);
    const next = trackScene(scene, y, extreme, end);
    extreme = next.extreme;
    show(next.scene, true);
  }

  function scroll() {
    const y = scrollY;
    lastScroll = performance.now();
    if (deferUntil) {
      previous = y;
      if (y <= 2 || y >= deferUntil - 2) scheduleLayout();
      return;
    }
    if (pending && byTouch && !touching && y !== previous) {
      window.clearTimeout(timer);
      timer = window.setTimeout(settle, touchGap);
    }
    follow(y);
  }

  function wheel(event: WheelEvent) {
    if (event.defaultPrevented || event.ctrlKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) {
      cancel();
      return;
    }
    const distance =
      event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? event.deltaY : Math.sign(event.deltaY) * crossingStep;
    request(false, distance);
  }

  function key(event: KeyboardEvent) {
    const target = event.target instanceof Element ? event.target : null;
    if (
      !crossingKeys.has(event.key) ||
      event.defaultPrevented ||
      event.metaKey ||
      event.altKey ||
      event.ctrlKey ||
      target?.closest("input, textarea, select, [contenteditable]") ||
      (event.key === " " && target?.closest("a[href], button, summary"))
    ) {
      cancel();
      return;
    }
    const up = upKeys.has(event.key) || (event.key === " " && event.shiftKey);
    request(false, up ? -crossingStep : crossingStep);
  }

  function touchStart(event: TouchEvent) {
    touching = event.touches.length === 1;
    if (touching) request(true);
    else cancel();
  }

  function touchEnd(event: TouchEvent) {
    touching = false;
    if (event.touches.length > 0) cancel();
    else if (pending) request(true);
  }

  function touchCancel() {
    touching = false;
    cancel();
  }

  function restore() {
    cancel();
    scheduleLayout();
  }

  const observer = new ResizeObserver(scheduleLayout);
  observer.observe(grid);
  observer.observe(stage);
  query.addEventListener("change", fetchWash, options);
  window.addEventListener("resize", scheduleLayout, options);
  window.addEventListener("scroll", scroll, options);
  window.addEventListener("wheel", wheel, options);
  window.addEventListener("touchstart", touchStart, options);
  window.addEventListener("touchend", touchEnd, options);
  window.addEventListener("touchcancel", touchCancel, options);
  window.addEventListener("popstate", restore, options);
  window.addEventListener("pageshow", restore, options);
  document.addEventListener("keydown", key, options);
  document.addEventListener("pointerdown", cancel, options);
  document.addEventListener("click", cancel, options);
  art.addEventListener("load", prepare, options);
  wash.addEventListener("load", prepare, options);
  if (query.matches) wash.setAttribute("loading", "eager");
  void prepare();

  return () => {
    controller.abort();
    observer.disconnect();
    cancelAnimationFrame(frame);
    disable();
    for (const name of coverProperties) root.style.removeProperty(`--cover-${name}`);
  };
}

/**
 * Pairs the wide cover with the Projects opening without rendering anything. Both decorative layers stay pinned under
 * the bar while the page scrolls natively: crossing from the cover fades the drawing out as it settles onto the
 * Projects ink wash, and crossing back brings it in again. When wheel, key or swipe input stops part-way across, one
 * smooth scroll finishes on the end the scene already shows. Nothing ever locks or holds the page.
 */
export function CoverMotion() {
  useLayoutEffect(() => {
    if (
      typeof ResizeObserver === "undefined" ||
      typeof matchMedia === "undefined" ||
      typeof HTMLImageElement.prototype.decode !== "function" ||
      typeof CSS === "undefined" ||
      !CSS.supports("position", "sticky") ||
      !("scrollBehavior" in document.documentElement.style)
    )
      return;
    const grid = document.querySelector<HTMLElement>("[data-intro-grid]");
    const projects = document.getElementById("projects");
    const art = grid?.querySelector<HTMLImageElement>("[data-cover-art] img");
    const stage = projects?.querySelector<HTMLElement>("[data-projects-stage]");
    const wash = stage?.querySelector<HTMLImageElement>("[data-projects-wash] img");
    if (!grid || !projects || !art || !stage || !wash) return;
    return connectCover(grid, projects, art, wash, stage);
  }, []);
  return null;
}
