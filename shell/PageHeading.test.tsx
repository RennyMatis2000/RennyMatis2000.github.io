import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { PageHeading } from "./PageHeading";

afterEach(cleanup);

test("PageHeading names the page in a focusable h1 and the owner beside it", () => {
  render(<PageHeading title="About" owner="Site Owner" />);

  const heading = screen.getByRole("heading", { level: 1, name: "About" });
  expect(heading.getAttribute("tabindex")).toBe("-1");
  const owner = document.querySelector("[data-page-owner]");
  expect(owner?.textContent).toBe("Site Owner");
  expect(owner?.parentElement).toBe(heading.parentElement);
});
