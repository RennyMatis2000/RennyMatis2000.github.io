import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { startFitCheck } from "./fitLayout";
import { PanelFrame } from "./PanelFrame";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: true,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  delete document.documentElement.dataset.layout;
});

function renderFrame(layout: "staged" | "stacked") {
  document.documentElement.dataset.layout = layout;
  render(
    <>
      <PanelFrame
        name="Name"
        intro={<p>Intro</p>}
        menu={
          <nav aria-label="Main">
            <a href="/about/">About</a>
          </nav>
        }
      />
      <main />
    </>,
  );
}

test("on a phone the Menu button opens the menu, and Escape closes it and returns focus", () => {
  renderFrame("stacked");
  const button = screen.getByRole("button", { name: "Menu" });
  const sheet = document.getElementById("site-menu");
  expect(button.getAttribute("aria-expanded")).toBe("false");
  expect(sheet?.hasAttribute("inert")).toBe(true);

  fireEvent.click(button);
  expect(button.getAttribute("aria-expanded")).toBe("true");
  expect(sheet?.hasAttribute("inert")).toBe(false);
  expect(document.activeElement).toBe(screen.getByRole("link", { name: "About" }));

  fireEvent.keyDown(document, { key: "Escape" });
  expect(button.getAttribute("aria-expanded")).toBe("false");
  expect(sheet?.hasAttribute("inert")).toBe(true);
  expect(document.activeElement).toBe(button);
});

test("on a phone a tap outside the bar or a menu link closes the menu", () => {
  renderFrame("stacked");
  const button = screen.getByRole("button", { name: "Menu" });
  fireEvent.click(button);
  fireEvent.pointerDown(document.body);
  expect(button.getAttribute("aria-expanded")).toBe("false");

  fireEvent.click(button);
  fireEvent.click(screen.getByRole("link", { name: "About" }));
  expect(button.getAttribute("aria-expanded")).toBe("false");
});

test("on a phone the open menu dims the page, and a tap on the dimmed page closes it on its click", () => {
  renderFrame("stacked");
  const button = screen.getByRole("button", { name: "Menu" });
  const scrim = document.querySelector<HTMLElement>("[data-scrim]");
  if (scrim === null) throw new Error("Missing scrim");
  expect(scrim.hasAttribute("data-open")).toBe(false);

  fireEvent.click(button);
  expect(scrim.hasAttribute("data-open")).toBe(true);
  fireEvent.pointerDown(scrim);
  expect(button.getAttribute("aria-expanded")).toBe("true");
  fireEvent.click(scrim);
  expect(button.getAttribute("aria-expanded")).toBe("false");
  expect(scrim.hasAttribute("data-open")).toBe(false);
});

test("on a wide screen the side panel button hides the panel and shows it again", () => {
  renderFrame("staged");
  const toggle = screen.getByRole("button", { name: "Side panel" });
  const body = document.getElementById("site-panel");
  const header = screen.getByRole("banner");
  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  expect(document.getElementById("site-menu")?.hasAttribute("inert")).toBe(false);

  act(() => toggle.click());
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  expect(header.hasAttribute("data-collapsed")).toBe(true);
  expect(body?.hasAttribute("inert")).toBe(true);

  act(() => toggle.click());
  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  expect(header.hasAttribute("data-collapsed")).toBe(false);
  expect(body?.hasAttribute("inert")).toBe(false);
});

test("folding a panel whose folded page overflows stacks the page once, keeps the fold and does not loop", async () => {
  renderFrame("staged");
  const root = document.documentElement;
  const header = screen.getByRole("banner");
  const region = document.getElementById("site-panel");
  if (region === null) throw new Error("Missing panel body");
  header.style.position = "fixed";
  document.body.appendChild(document.createElement("div")).setAttribute("data-fit-probe", "");
  let switches = 0;
  Object.defineProperties(region, {
    clientWidth: { value: 100 },
    scrollWidth: { value: 100 },
    clientHeight: { value: 100 },
    scrollHeight: { get: () => (header.hasAttribute("data-collapsed") && switches < 20 ? 101 : 100) },
  });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe = vi.fn();
    },
  );
  const counter = new MutationObserver((records) => {
    switches += records.length;
  });
  counter.observe(root, { attributeFilter: ["data-layout"] });
  const listeners = vi.spyOn(window, "addEventListener");
  startFitCheck();
  try {
    expect(root.dataset.layout).toBe("staged");
    await act(async () => {
      screen.getByRole("button", { name: "Side panel" }).click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(switches).toBe(1);
    expect(root.dataset.layout).toBe("stacked");
    expect(header.hasAttribute("data-collapsed")).toBe(true);
    expect(region.hasAttribute("inert")).toBe(false);
  } finally {
    counter.disconnect();
    for (const [type, listener] of listeners.mock.calls) window.removeEventListener(type, listener);
    listeners.mockRestore();
  }
});
