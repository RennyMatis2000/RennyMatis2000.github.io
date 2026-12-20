import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { slug } from "../../content";
import { DemoButton } from "./DemoButton";

afterEach(cleanup);

test("the demonstration link stays in the same tab and has decorative play and forward icons", () => {
  render(<DemoButton title="Sample project" slug={slug("sample-project")} />);
  const link = screen.getByRole("link", { name: "View demonstration video for Sample project" });
  expect(link.textContent).toBe("View demonstration");
  expect(link.getAttribute("href")).toBe("/projects/sample-project/#demonstration");
  expect(link.hasAttribute("target")).toBe(false);
  expect(link.hasAttribute("rel")).toBe(false);
  expect(link.querySelectorAll('svg[aria-hidden="true"]')).toHaveLength(2);
  expect(link.lastElementChild?.getAttribute("data-link-arrow")).toBe("forward");
});
