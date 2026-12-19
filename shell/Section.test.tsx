import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { sections } from "../content";

import { Section } from "./Section";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const [intro, ...laterSections] = sections;

test.each(laterSections)(
  "the $id section opens with its label, a focusable statement, accented word and lead",
  (section) => {
    render(<Section section={section}>Body</Section>);
    const region = screen.getByRole("region", { name: section.label });
    expect(region.id).toBe(section.id);
    const heading = within(region).getByRole("heading", { level: 2, name: section.title + " " + section.accent });
    expect(heading.getAttribute("tabindex")).toBe("-1");
    expect(heading.querySelector("em")?.textContent).toBe(section.accent);
    const lead = "lead" in section && typeof section.lead === "string" ? section.lead : undefined;
    const opening = heading.parentElement;
    expect(opening?.firstElementChild?.textContent).toBe(section.label);
    expect(opening?.firstElementChild?.nextElementSibling).toBe(heading);
    if (lead !== undefined && lead.trim() !== "") {
      expect(within(region).getByText(lead)).toBeTruthy();
      expect(opening?.children).toHaveLength(3);
    } else {
      expect(opening?.children).toHaveLength(2);
    }
  },
);

test("the Intro is named by its label, leaves its heading to its body, and never reveals", () => {
  const observed: Element[] = [];
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe = (element: Element) => {
        observed.push(element);
      };
      disconnect = () => undefined;
    },
  );
  render(<Section section={intro}>Body</Section>);
  const region = screen.getByRole("region", { name: intro.label });
  expect(region.id).toBe("intro");
  expect(region.hasAttribute("data-reveal")).toBe(false);
  expect(observed).toEqual([]);
  expect(screen.queryByRole("heading")).toBeNull();
});

test("later sections opt into one-time reveals and mark data-revealed on first intersection", () => {
  let callback: IntersectionObserverCallback | undefined;
  const disconnect = vi.fn();
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(cb: IntersectionObserverCallback) {
        callback = cb;
      }
      observe = () => undefined;
      disconnect = disconnect;
    },
  );
  const firstLater = laterSections[0];
  if (firstLater === undefined) throw new Error("Missing later section");
  render(<Section section={firstLater}>Body</Section>);
  const region = screen.getByRole("region", { name: firstLater.label });
  expect(region.hasAttribute("data-reveal")).toBe(true);
  expect(region.hasAttribute("data-revealed")).toBe(false);

  const rect = DOMRect.fromRect();
  const entry: IntersectionObserverEntry = {
    boundingClientRect: rect,
    intersectionRatio: 1,
    intersectionRect: rect,
    isIntersecting: true,
    rootBounds: null,
    target: region,
    time: 0,
  };
  callback?.([entry], new IntersectionObserver(() => undefined));
  expect(region.hasAttribute("data-revealed")).toBe(true);
  expect(disconnect).toHaveBeenCalledOnce();
});
