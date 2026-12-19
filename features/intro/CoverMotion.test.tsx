import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Intro } from "./Intro";

const root = document.documentElement;
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const decode = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "decode");
const fonts = Object.getOwnPropertyDescriptor(document, "fonts");

beforeEach(() => {
  Object.defineProperty(root, "clientHeight", { configurable: true, value: 900 });
  Object.defineProperty(root, "clientWidth", { configurable: true, value: 1440 });
  Object.defineProperty(root, "scrollHeight", { configurable: true, value: 5000 });
  Object.defineProperty(document, "fonts", { configurable: true, value: { ready: Promise.resolve() } });
  root.style.setProperty("scroll-behavior", "auto");
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(root, "clientHeight");
  Reflect.deleteProperty(root, "clientWidth");
  Reflect.deleteProperty(root, "scrollHeight");
  if (fonts) Object.defineProperty(document, "fonts", fonts);
  else Reflect.deleteProperty(document, "fonts");
  if (decode) Object.defineProperty(HTMLImageElement.prototype, "decode", decode);
  else Reflect.deleteProperty(HTMLImageElement.prototype, "decode");
  root.removeAttribute("style");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function setup({ matches = true, decoded = true, projectsTop = 900 } = {}) {
  const preference = Object.assign(new EventTarget(), { matches });
  vi.stubGlobal("matchMedia", () => preference);
  vi.stubGlobal("CSS", { supports: () => true });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    callback(0);
    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", () => undefined);
  Object.defineProperty(HTMLImageElement.prototype, "decode", {
    configurable: true,
    value: () => (decoded ? Promise.resolve() : Promise.reject(new Error("broken image"))),
  });
  const scrollTo = vi.fn();
  vi.stubGlobal("scrollTo", scrollTo);
  vi.stubGlobal("scrollY", 0);
  const scroll = (y: number) => {
    vi.stubGlobal("scrollY", y);
    fireEvent.scroll(window);
  };
  const { container, unmount } = render(
    <>
      <style>{"[data-intro-grid] { --cover-motion: 1 }"}</style>
      <Intro />
      <section id="projects" style={{ scrollMarginTop: 60 }}>
        <h2 tabIndex={-1}>Projects</h2>
        <div
          data-projects-stage=""
          dangerouslySetInnerHTML={{
            __html: '<div><div data-projects-wash=""><img alt="" loading="lazy"></div></div>',
          }}
        />
      </section>
    </>,
  );
  const grid = container.querySelector<HTMLElement>("[data-intro-grid]");
  const picture = container.querySelector<HTMLElement>("[data-cover-art]");
  const art = picture?.querySelector("img");
  const section = container.querySelector<HTMLElement>("#projects");
  const stage = container.querySelector<HTMLElement>("[data-projects-stage]");
  if (!grid || !picture || !art || !section || !stage) throw new Error("Missing cover fixture");
  vi.spyOn(art, "naturalWidth", "get").mockReturnValue(1920);
  vi.spyOn(art, "naturalHeight", "get").mockReturnValue(1080);
  grid.getBoundingClientRect = () => new DOMRect(0, 60 - scrollY, 1440, 840);
  picture.getBoundingClientRect = () => new DOMRect(0, 60, 1440, 670);
  section.getBoundingClientRect = () => new DOMRect(0, projectsTop - scrollY, 1440, 3000);
  stage.getBoundingClientRect = () => new DOMRect(0, projectsTop - scrollY, 1440, 840);
  return { scroll, scrollTo, preference, unmount };
}

const paired = () => "coverPaired" in root.dataset;

test("pairs the cover with the Projects opening once both pictures decode, measured from the page", async () => {
  setup();
  expect(document.querySelector("[data-projects-wash] img")?.getAttribute("loading")).toBe("eager");
  await vi.waitFor(() => expect(paired()).toBe(true));
  expect(root.dataset.coverScene).toBe("intro");
  expect(root.style.getPropertyValue("--cover-distance")).toBe("840px");
  expect(root.style.getPropertyValue("--cover-height")).toBe("840px");
  expect(root.style.getPropertyValue("--cover-source-width")).toBe("1440px");
  expect(Number(root.style.getPropertyValue("--cover-scale"))).toBeCloseTo((840 * 16) / 9 / 1440);
  expect(root.style.getPropertyValue("--cover-shift")).toBe(`${(840 - 670) * 0.76}px`);
});

test("leaves the page unpaired when a picture fails, the gate fails or the opening is not one screen", async () => {
  for (const options of [{ decoded: false }, { matches: false }, { projectsTop: 1000 }]) {
    const { unmount } = setup(options);
    await pause(20);
    expect(paired()).toBe(false);
    if (options.matches === false)
      expect(document.querySelector("[data-projects-wash] img")?.getAttribute("loading")).toBe("lazy");
    unmount();
  }
});

test("a short wheel step down from the cover fades the drawing and finishes with one smooth scroll to Projects", async () => {
  const { scroll, scrollTo } = setup();
  await vi.waitFor(() => expect(paired()).toBe(true));
  fireEvent.wheel(window, { deltaY: 40 });
  scroll(40);
  expect(root.dataset.coverScene).toBe("projects");
  expect("coverAnimate" in root.dataset).toBe(true);
  await pause(120);
  expect(scrollTo).toHaveBeenCalledTimes(1);
  expect(scrollTo).toHaveBeenCalledWith({ top: 840, behavior: "smooth" });
  expect(root.style.overflow).toBe("");
});

test("a short step up from Projects brings the drawing back and finishes on the cover", async () => {
  const { scroll, scrollTo } = setup();
  await vi.waitFor(() => expect(paired()).toBe(true));
  scroll(840);
  expect(root.dataset.coverScene).toBe("projects");
  await pause(120);
  fireEvent.keyDown(document.body, { key: "ArrowUp" });
  scroll(800);
  expect(root.dataset.coverScene).toBe("intro");
  await pause(120);
  expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 0, behavior: "smooth" });
});

test("a wheel step the browser animates slowly finishes on Projects once it has gone the whole step", async () => {
  const { scroll, scrollTo } = setup();
  await vi.waitFor(() => expect(paired()).toBe(true));
  fireEvent.wheel(window, { deltaY: 16 });
  scroll(15);
  await pause(120);
  expect(scrollTo).not.toHaveBeenCalled();
  scroll(16);
  expect(root.dataset.coverScene).toBe("projects");
  await pause(120);
  expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 840, behavior: "smooth" });
});

test("a key whose scroll starts after the settle delay still finishes on Projects", async () => {
  const { scroll, scrollTo } = setup();
  await vi.waitFor(() => expect(paired()).toBe(true));
  fireEvent.keyDown(document.body, { key: "PageDown" });
  await pause(120);
  expect(scrollTo).not.toHaveBeenCalled();
  scroll(300);
  expect(root.dataset.coverScene).toBe("projects");
  await pause(120);
  expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 840, behavior: "smooth" });
});

test("a reversal back to the cover and a nudge smaller than a step are left where the reader put them", async () => {
  const { scroll, scrollTo } = setup();
  await vi.waitFor(() => expect(paired()).toBe(true));
  fireEvent.wheel(window, { deltaY: 40 });
  scroll(40);
  fireEvent.wheel(window, { deltaY: -40 });
  scroll(0);
  expect(root.dataset.coverScene).toBe("intro");
  await pause(120);
  fireEvent.wheel(window, { deltaY: 10 });
  scroll(10);
  await pause(120);
  expect(scrollTo).not.toHaveBeenCalled();
  expect(root.dataset.coverScene).toBe("intro");
});

test("a wheel step that scrolls less than it reports finishes on Projects without waiting out the cap", async () => {
  const { scroll, scrollTo } = setup();
  await vi.waitFor(() => expect(paired()).toBe(true));
  fireEvent.wheel(window, { deltaY: 150 });
  scroll(100);
  await pause(120);
  expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 840, behavior: "smooth" });
});

test("a reversal whose second step has not scrolled yet is never finished towards Projects", async () => {
  const { scroll, scrollTo } = setup();
  await vi.waitFor(() => expect(paired()).toBe(true));
  fireEvent.wheel(window, { deltaY: 100 });
  scroll(100);
  fireEvent.wheel(window, { deltaY: -100 });
  await pause(120);
  expect(scrollTo).not.toHaveBeenCalled();
  scroll(0);
  await pause(120);
  expect(scrollTo).not.toHaveBeenCalled();
  expect(root.dataset.coverScene).toBe("intro");
});

test("a click, Back or a jump that stops part-way without the reader's input is left alone", async () => {
  const { scroll, scrollTo } = setup();
  await vi.waitFor(() => expect(paired()).toBe(true));
  fireEvent.wheel(window, { deltaY: 40 });
  fireEvent.click(document.body);
  scroll(300);
  await pause(120);
  scroll(400);
  fireEvent(window, new PopStateEvent("popstate"));
  await pause(120);
  expect(scrollTo).not.toHaveBeenCalled();
});

test("scrolling up from the chapters and stopping part-way finishes back on the cover", async () => {
  const { scroll, scrollTo } = setup();
  await vi.waitFor(() => expect(paired()).toBe(true));
  scroll(2000);
  scroll(900);
  fireEvent.wheel(window, { deltaY: -100 });
  scroll(800);
  scroll(700);
  expect(root.dataset.coverScene).toBe("intro");
  await pause(120);
  expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 0, behavior: "smooth" });
});

test("a far jump never flips the scene back, and a step past Projects carries on into the chapters", async () => {
  const { scroll, scrollTo } = setup();
  await vi.waitFor(() => expect(paired()).toBe(true));
  scroll(300);
  expect(root.dataset.coverScene).toBe("projects");
  scroll(560);
  scroll(2000);
  expect(root.dataset.coverScene).toBe("projects");
  scroll(840);
  expect(root.dataset.coverScene).toBe("projects");
  await pause(120);
  fireEvent.wheel(window, { deltaY: 100 });
  scroll(940);
  await pause(120);
  expect(scrollTo).not.toHaveBeenCalled();
});

test("turning the gate off unpairs the page, and unmounting removes every trace", async () => {
  const { preference, unmount } = setup();
  await vi.waitFor(() => expect(paired()).toBe(true));
  Object.assign(preference, { matches: false });
  preference.dispatchEvent(new Event("change"));
  expect(paired()).toBe(false);
  Object.assign(preference, { matches: true });
  preference.dispatchEvent(new Event("change"));
  expect(paired()).toBe(true);
  unmount();
  expect(paired()).toBe(false);
  expect(root.dataset.coverScene).toBeUndefined();
  expect(root.style.getPropertyValue("--cover-distance")).toBe("");
});
