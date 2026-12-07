import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { contactLinks } from "../content";
import { Opener } from "./Opener";

afterEach(cleanup);

test("applies the shared profile link policy in the opener", () => {
  render(<Opener />);
  const { github, linkedin, resume, email } = contactLinks;
  expect(screen.getAllByRole("link")).toHaveLength(4);

  for (const { name, href } of [github, linkedin]) {
    const link = screen.getByRole("link", { name: `${name} (opens in a new tab)` });
    expect(link.getAttribute("href")).toBe(href);
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener");
  }

  for (const { name, href } of [resume, email]) {
    const link = screen.getByRole("link", { name });
    expect(link.getAttribute("href")).toBe(href);
    expect(link.hasAttribute("target")).toBe(false);
    expect(link.hasAttribute("rel")).toBe(false);
  }
});
