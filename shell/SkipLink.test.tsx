import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { SkipLink } from "./SkipLink";

afterEach(cleanup);

test("the skip link leads to the page's main landmark", () => {
  render(<SkipLink />);
  expect(screen.getByRole("link", { name: "Skip to content" }).getAttribute("href")).toBe("#main");
});
