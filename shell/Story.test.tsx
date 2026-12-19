import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Story } from "./Story";

beforeEach(() => {
  document.documentElement.style.fontSize = "16px";
  vi.stubGlobal("innerWidth", 1440);
  vi.stubGlobal("innerHeight", 900);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  const media = Object.assign(new EventTarget(), { matches: true });
  vi.stubGlobal("matchMedia", () => media);
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.documentElement.style.removeProperty("font-size");
});

test("pins a chapter and uses the header height as the inset", () => {
  const header = document.createElement("header");
  let headerHeight = 100;
  Object.defineProperty(header, "offsetHeight", {
    get: () => headerHeight,
    configurable: true,
  });
  document.body.append(header);

  const { container } = render(
    <Story>
      <article data-pin="">
        <div data-panel="">
          <ol>
            <li data-step="">Step 1</li>
            <li data-step="">Step 2</li>
          </ol>
        </div>
      </article>
    </Story>,
  );

  const chapter = container.querySelector("[data-pin]");
  const panel = container.querySelector("[data-panel]");
  if (!chapter || !panel) throw new Error("Missing chapter elements");

  expect(chapter.hasAttribute("data-pinned")).toBe(true);

  Object.defineProperty(chapter, "offsetHeight", { value: 1600, configurable: true });
  Object.defineProperty(panel, "offsetHeight", { value: 800, configurable: true });
  vi.spyOn(chapter, "getBoundingClientRect").mockReturnValue(DOMRect.fromRect({ y: -350 }));

  window.dispatchEvent(new Event("resize"));
  vi.advanceTimersToNextFrame();
  expect(chapter.hasAttribute("data-pinned")).toBe(true);
  expect(container.querySelector("[aria-current]")).toBe(container.querySelector("[data-step]:last-child"));

  headerHeight = 0;
  window.dispatchEvent(new Event("resize"));
  vi.advanceTimersToNextFrame();
  expect(container.querySelector("[aria-current]")).toBe(container.querySelector("[data-step]:first-child"));
});

test("clears the page header when keyboard focus lands inside Story", () => {
  const scrollBySpy = vi.fn();
  vi.stubGlobal("scrollBy", scrollBySpy);

  render(
    <>
      <header data-testid="top-bar" />
      <Story>
        <a href="#section" data-testid="story-link">
          Jump to section
        </a>
      </Story>
    </>,
  );

  const header = screen.getByTestId("top-bar");
  const link = screen.getByTestId("story-link");
  header.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 0, width: 1440, height: 60 });
  link.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 48, width: 200, height: 44 });
  link.style.outlineStyle = "solid";
  link.style.outlineWidth = "2px";
  link.style.outlineOffset = "2px";

  link.focus();

  expect(scrollBySpy).toHaveBeenCalledExactlyOnceWith({ top: -20, behavior: "instant" });
});
