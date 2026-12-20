import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { LinkArrow } from "./LinkArrow";

afterEach(cleanup);

test.each(["out", "forward", "back", "down"] as const)("the %s arrow is a hidden drawing with no text", (direction) => {
  const { container } = render(
    <a href="/elsewhere/">
      Elsewhere <LinkArrow direction={direction} />
    </a>,
  );
  const arrow = container.querySelector("svg");
  expect(arrow?.getAttribute("data-link-arrow")).toBe(direction);
  expect(arrow?.getAttribute("aria-hidden")).toBe("true");
  expect(arrow?.getAttribute("focusable")).toBe("false");
  expect(container.textContent).toBe("Elsewhere ");
});
