import { cleanup, render, within } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { contactLinks } from "../../content";
import { ContactDock } from "./ContactDock";
import styles from "./ContactDock.module.css";

afterEach(cleanup);

test("renders one dock element holding Email and Resume links in order with the dock class", () => {
  const { container } = render(<ContactDock />);
  const docks = container.querySelectorAll("[data-dock]");
  expect(docks).toHaveLength(1);
  const dock = docks[0];
  if (!(dock instanceof HTMLElement)) throw new Error("Missing dock");
  if (!styles.dock) throw new Error("Missing dock class");
  expect(dock.classList.contains(styles.dock)).toBe(true);

  const links = within(dock).getAllByRole("link");
  expect(links).toHaveLength(2);
  expect(links.map((link) => link.textContent)).toEqual([contactLinks.email.label, contactLinks.resume.label]);
  expect(links.map((link) => link.getAttribute("href"))).toEqual([contactLinks.email.href, contactLinks.resume.href]);
});
