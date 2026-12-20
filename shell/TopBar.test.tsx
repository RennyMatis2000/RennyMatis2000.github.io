import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { contactLinks, profile, sections } from "../content";
import { themeStorageKey } from "./theme";
import { TopBar } from "./TopBar";

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe = () => undefined;
      disconnect = () => undefined;
    },
  );
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
});

afterEach(() => {
  cleanup();
  delete document.documentElement.dataset.theme;
  localStorage.clear();
  vi.unstubAllGlobals();
});

test.each(["#", "/#"] as const)("with the link base %s, the bar links every section and the resume", (base) => {
  render(<TopBar base={base} />);
  const bar = screen.getByRole("banner");
  const [intro, ...linked] = sections;

  const links = within(bar).getAllByRole("link");
  expect(links.map((link) => [link.getAttribute("aria-label") ?? link.textContent, link.getAttribute("href")])).toEqual(
    [
      [profile.name, `${base}${intro.id}`],
      ...linked.map(({ id, label }) => [label, `${base}${id}`]),
      [contactLinks.resume.accessibleName, contactLinks.resume.href],
    ],
  );
  expect(links.at(-1)?.textContent).toBe(contactLinks.resume.label);
  expect(links.at(-1)?.querySelector("[data-link-arrow]")?.getAttribute("data-link-arrow")).toBe("out");
  expect(links.slice(0, -1).some((link) => link.querySelector("[data-link-arrow]"))).toBe(false);
  expect(links).toHaveLength(sections.length + 1);

  const nav = within(bar).getByRole("navigation", { name: "Sections" });
  expect(within(nav).getAllByRole("link")).toEqual(links.slice(1));
  expect(bar.hasAttribute("data-menu-ready")).toBe(true);
});

test("server-rendered TopBar omits data-menu-ready until client hydration so blocked JS keeps scrollable links usable", () => {
  const html = renderToStaticMarkup(<TopBar base="#" />);
  expect(html).not.toContain("data-menu-ready");
  expect(html).not.toContain("Breakout-Bubble");
});

test("the theme control toggles between light and dark and saves the choice", () => {
  render(<TopBar base="#" />);
  const bar = screen.getByRole("banner");
  const toDark = within(bar).getByRole("button", { name: "Dark theme" });
  fireEvent.click(toDark);
  expect(document.documentElement.dataset.theme).toBe("dark");
  expect(localStorage.getItem(themeStorageKey)).toBe("dark");

  const toLight = within(bar).getByRole("button", { name: "Light theme" });
  fireEvent.click(toLight);
  expect(document.documentElement.dataset.theme).toBe("light");
  expect(localStorage.getItem(themeStorageKey)).toBe("light");
});

function renderPage() {
  render(
    <>
      <a href="#main">Skip to content</a>
      <TopBar base="#" />
      <main id="main">
        <h2 tabIndex={-1}>Projects</h2>
      </main>
    </>,
  );
  const bar = screen.getByRole("banner");
  return {
    bar,
    button: within(bar).getByRole("button", { name: "Menu" }),
    nav: within(bar).getByRole("navigation", { name: "Sections" }),
    main: screen.getByRole("main"),
  };
}

const closings = {
  "the Menu button": ({ button }: ReturnType<typeof renderPage>) => fireEvent.click(button),
  Escape: () => fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" }),
  "a hashchange": () => fireEvent(window, new HashChangeEvent("hashchange")),
  "a click outside the menu": ({ main }: ReturnType<typeof renderPage>) => {
    fireEvent.pointerDown(main);
    fireEvent.pointerUp(main);
    fireEvent.click(main);
  },
  "a tap outside the menu": ({ main }: ReturnType<typeof renderPage>) => {
    fireEvent.pointerDown(main);
    fireEvent.touchStart(main);
    fireEvent.pointerUp(main);
    fireEvent.touchEnd(main);
  },
};

test.each(Object.entries(closings))(
  "Rule 3 InertMatchesMenu: open makes all but the bar's menu inert, and closing by %s clears it before focus moves",
  (_, closeBy) => {
    const page = renderPage();
    const { bar, button, nav, main } = page;
    const inert = () => Array.from(document.querySelectorAll("[inert]"));
    expect(inert()).toEqual([]);

    fireEvent.click(button);
    const name = within(bar).getByRole("link", { name: profile.name, hidden: true });
    expect(inert()).toEqual(expect.arrayContaining([screen.getByText("Skip to content"), name, main]));
    for (const element of [button, nav, ...nav.querySelectorAll("a, button")]) {
      expect(element.closest("[inert]")).toBeNull();
    }
    expect(nav.contains(document.activeElement)).toBe(true);

    const inertWhenFocused: Element[][] = [];
    button.addEventListener("focus", () => inertWhenFocused.push(inert()));
    closeBy(page);
    expect(inert()).toEqual([]);
    expect(inertWhenFocused).toEqual([[]]);
    expect(document.activeElement).toBe(button);
  },
);

test.each(Object.entries(closings))(
  "Rule 7 ExpandedMatchesMenu: aria-expanded follows opening and closing by %s",
  (_, closeBy) => {
    const page = renderPage();
    const { button, nav } = page;
    const expanded = () => button.getAttribute("aria-expanded");
    expect(button.getAttribute("aria-controls")).toBe(nav.id);
    expect(expanded()).toBe("false");

    fireEvent.click(button);
    expect(expanded()).toBe("true");
    closeBy(page);
    expect(expanded()).toBe("false");
    fireEvent.click(button);
    expect(expanded()).toBe("true");
  },
);

function rectWithBottom(bottom: number): DOMRect {
  return {
    bottom,
    height: bottom,
    left: 0,
    right: 390,
    top: 0,
    width: 390,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  };
}

function renderPhoneThemePage(introBottom: number | null) {
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback));

  const [introSection, firstSection] = sections;
  render(
    <>
      <TopBar base={introBottom === null ? "/#" : "#"} />
      <main id="main">
        {introBottom !== null && <section id={introSection.id} />}
        <section id={firstSection.id} />
      </main>
    </>,
  );

  const bar = screen.getByRole("banner");
  Object.defineProperty(bar, "offsetHeight", { value: 64, configurable: true });
  if (introBottom !== null) {
    const intro = document.getElementById(introSection.id);
    if (intro === null) throw new Error("Missing intro section");
    vi.spyOn(intro, "getBoundingClientRect").mockReturnValue(rectWithBottom(introBottom));
  }

  const first = document.getElementById(firstSection.id);
  if (first === null) throw new Error("Missing first section");
  const scrollIntoView = vi.fn();
  Object.defineProperty(first, "scrollIntoView", { value: scrollIntoView, configurable: true });

  return {
    button: within(bar).getByRole("button", { name: "Menu" }),
    nav: within(bar).getByRole("navigation", { name: "Sections" }),
    scrollIntoView,
    flushFrames: () => {
      for (const frame of frames.splice(0)) frame(0);
    },
  };
}

test("in the open menu with the cover visible below the bar, switching theme closes the sheet, focuses Menu, and scrolls the first section into view", () => {
  const { button, nav, scrollIntoView, flushFrames } = renderPhoneThemePage(400);
  fireEvent.click(button);
  expect(button.getAttribute("aria-expanded")).toBe("true");

  fireEvent.click(within(nav).getByRole("button", { name: "Dark theme" }));

  expect(document.documentElement.dataset.theme).toBe("dark");
  expect(localStorage.getItem(themeStorageKey)).toBe("dark");
  expect(button.getAttribute("aria-expanded")).toBe("false");
  expect(document.activeElement).toBe(button);
  expect(document.querySelectorAll("[inert]")).toHaveLength(0);
  expect(scrollIntoView).not.toHaveBeenCalled();

  flushFrames();
  expect(scrollIntoView).toHaveBeenCalledTimes(1);
  expect(scrollIntoView).toHaveBeenCalledWith();
});

test.each([
  ["above the bar", 40],
  ["at the bar bottom", 65],
  ["absent", null],
] as const)(
  "in the open menu with the cover %s, switching theme closes the sheet and focuses Menu without scrolling",
  (_, introBottom) => {
    const { button, nav, scrollIntoView, flushFrames } = renderPhoneThemePage(introBottom);
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");

    fireEvent.click(within(nav).getByRole("button", { name: "Dark theme" }));

    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(button);

    flushFrames();
    expect(scrollIntoView).not.toHaveBeenCalled();
  },
);
