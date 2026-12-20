import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { useFocusClearance } from "./useFocusClearance";

function FocusBoundary({
  includeHeaderControl = false,
  nested = false,
}: {
  readonly includeHeaderControl?: boolean;
  readonly nested?: boolean;
}) {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  useFocusClearance(outerRef, { sticky: "header" });
  useFocusClearance(nested ? innerRef : outerRef, { sticky: "header" });

  return (
    <>
      <header data-testid="sticky-header">
        {includeHeaderControl && (
          <a href="#top" data-testid="header-link">
            Top
          </a>
        )}
      </header>
      <div ref={outerRef}>
        <div ref={innerRef}>
          <a href="#target" data-testid="content-link">
            Content link
          </a>
        </div>
      </div>
    </>
  );
}

let scrollBySpy: ReturnType<typeof vi.fn>;

function setRect(element: Element, top: number, height: number): void {
  element.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: top, width: 200, height });
}

beforeEach(() => {
  Object.defineProperty(window, "innerHeight", { configurable: true, value: 800 });
  scrollBySpy = vi.fn();
  vi.stubGlobal("scrollBy", scrollBySpy);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("useFocusClearance", () => {
  test("scrolls up when a keyboard-focused target sits under the sticky header", () => {
    render(<FocusBoundary />);
    const header = screen.getByTestId("sticky-header");
    const link = screen.getByTestId("content-link");
    setRect(header, 0, 60);
    setRect(link, 48, 44);
    link.style.outlineStyle = "solid";
    link.style.outlineWidth = "2px";
    link.style.outlineOffset = "2px";

    link.focus();

    expect(scrollBySpy).toHaveBeenCalledExactlyOnceWith({ top: -20, behavior: "instant" });
  });

  test("accounts for outline width and offset exceeding the minimum 8px pad", () => {
    render(<FocusBoundary />);
    const header = screen.getByTestId("sticky-header");
    const link = screen.getByTestId("content-link");
    setRect(header, 0, 60);
    setRect(link, 68, 44);
    link.style.outlineStyle = "solid";
    link.style.outlineWidth = "6px";
    link.style.outlineOffset = "5px";

    link.focus();

    expect(scrollBySpy).toHaveBeenCalledExactlyOnceWith({ top: -3, behavior: "instant" });
  });

  test("scrolls down when a target and its outline extend past the bottom viewport edge", () => {
    render(<FocusBoundary />);
    const header = screen.getByTestId("sticky-header");
    const link = screen.getByTestId("content-link");
    setRect(header, 0, 60);
    setRect(link, 760, 44);

    link.focus();

    expect(scrollBySpy).toHaveBeenCalledExactlyOnceWith({ top: 12, behavior: "instant" });
  });

  test("does not scroll when the target and outline sit strictly inside clearance boundaries", () => {
    render(<FocusBoundary />);
    const header = screen.getByTestId("sticky-header");
    const link = screen.getByTestId("content-link");
    setRect(header, 0, 60);
    setRect(link, 68, 44);

    link.focus();
    expect(scrollBySpy).not.toHaveBeenCalled();

    setRect(link, 748, 44);
    link.blur();
    link.focus();
    expect(scrollBySpy).not.toHaveBeenCalled();
  });

  test("clamps downward scroll on oversized focus targets so their top edge stays clear of the sticky header", () => {
    render(<FocusBoundary />);
    const header = screen.getByTestId("sticky-header");
    const link = screen.getByTestId("content-link");
    setRect(header, 0, 60);
    setRect(link, 100, 760);

    link.focus();
    expect(scrollBySpy).toHaveBeenCalledExactlyOnceWith({ top: 32, behavior: "instant" });

    scrollBySpy.mockClear();
    setRect(link, 68, 760);
    link.blur();
    link.focus();
    expect(scrollBySpy).not.toHaveBeenCalled();
  });

  test("ignores pointer-originated focus and restores clearance on subsequent keyboard navigation", () => {
    render(<FocusBoundary />);
    const header = screen.getByTestId("sticky-header");
    const link = screen.getByTestId("content-link");
    setRect(header, 0, 60);
    setRect(link, 760, 44);

    fireEvent.pointerDown(link);
    link.focus();
    fireEvent.pointerUp(link);
    expect(scrollBySpy).not.toHaveBeenCalled();

    link.blur();
    fireEvent.keyDown(document, { key: "Tab" });
    link.focus();
    expect(scrollBySpy).toHaveBeenCalledExactlyOnceWith({ top: 12, behavior: "instant" });
  });

  test("ignores elements without :focus-visible, zero-height targets, and controls inside header", () => {
    render(<FocusBoundary includeHeaderControl />);
    const header = screen.getByTestId("sticky-header");
    const headerLink = screen.getByTestId("header-link");
    const contentLink = screen.getByTestId("content-link");
    setRect(header, 0, 60);
    setRect(headerLink, 10, 44);

    headerLink.focus();
    fireEvent.focusIn(headerLink);
    expect(scrollBySpy).not.toHaveBeenCalled();

    setRect(contentLink, 40, 0);
    contentLink.focus();
    expect(scrollBySpy).not.toHaveBeenCalled();

    setRect(contentLink, 40, 44);
    vi.spyOn(contentLink, "matches").mockReturnValue(false);
    contentLink.blur();
    contentLink.focus();
    expect(scrollBySpy).not.toHaveBeenCalled();
  });

  test("processes each focusin event at most once across nested focus-clearance containers", () => {
    render(<FocusBoundary nested />);
    const header = screen.getByTestId("sticky-header");
    const link = screen.getByTestId("content-link");
    setRect(header, 0, 60);
    setRect(link, 48, 44);

    link.focus();

    expect(scrollBySpy).toHaveBeenCalledOnce();
  });

  test("measures clearance from the element matching the custom sticky selector", () => {
    function CustomBoundary() {
      const ref = useRef<HTMLDivElement>(null);
      useFocusClearance(ref, { sticky: "[data-sticky]" });
      return (
        <>
          <header data-testid="other-header" />
          <div data-sticky="" data-testid="custom-sticky" />
          <div ref={ref}>
            <a href="#target" data-testid="custom-link">
              Custom target
            </a>
          </div>
        </>
      );
    }

    render(<CustomBoundary />);
    const header = screen.getByTestId("other-header");
    const sticky = screen.getByTestId("custom-sticky");
    const link = screen.getByTestId("custom-link");
    setRect(header, 0, 120);
    setRect(sticky, 0, 60);
    setRect(link, 48, 44);
    link.style.outlineStyle = "solid";
    link.style.outlineWidth = "2px";
    link.style.outlineOffset = "2px";

    link.focus();

    expect(scrollBySpy).toHaveBeenCalledExactlyOnceWith({ top: -20, behavior: "instant" });
  });

  test("ignores focus moves on controls inside the custom sticky element", () => {
    function CustomStickyControlBoundary() {
      const ref = useRef<HTMLDivElement>(null);
      useFocusClearance(ref, { sticky: "[data-sticky]" });
      return (
        <div ref={ref}>
          <div data-sticky="" data-testid="custom-sticky">
            <a href="#top" data-testid="sticky-control">
              Top
            </a>
          </div>
        </div>
      );
    }

    render(<CustomStickyControlBoundary />);
    const sticky = screen.getByTestId("custom-sticky");
    const control = screen.getByTestId("sticky-control");
    setRect(sticky, 0, 60);
    setRect(control, 10, 44);

    control.focus();

    expect(scrollBySpy).not.toHaveBeenCalled();
  });
});
