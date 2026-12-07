import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { Menu } from "./Menu";

const navigation = vi.hoisted(() => ({ pathname: "/" }));

vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => ({ push: vi.fn() }),
}));

afterEach(cleanup);

const cases = [
  { pathname: "/", current: "Projects" },
  { pathname: "/about/", current: "About" },
  { pathname: "/about", current: "About" },
  { pathname: "/contact/", current: "Contact" },
];

describe("Menu", () => {
  test.each(cases)("marks $current as the current page at $pathname", ({ pathname, current }) => {
    navigation.pathname = pathname;
    render(<Menu />);
    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual(["Projects", "About", "Contact"]);
    for (const link of links) {
      expect(link.getAttribute("aria-current")).toBe(link.textContent === current ? "page" : null);
    }
  });

  test("marks no page at an address outside the menu", () => {
    navigation.pathname = "/no-such-page/";
    render(<Menu />);
    expect(screen.getAllByRole("link").filter((link) => link.hasAttribute("aria-current"))).toEqual([]);
  });
});
