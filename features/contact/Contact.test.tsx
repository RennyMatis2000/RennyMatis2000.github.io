import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { contactButtons, contactClosing, profile, profileAvailability } from "../../content";
import { Contact } from "./Contact";

afterEach(cleanup);

test("Contact offers a copyable address, direct links and availability", () => {
  render(<Contact />);
  const directButtons = contactButtons.filter(({ kind }) => kind === "email" || kind === "linkedin");

  expect(screen.getByText(profileAvailability)).toBeTruthy();
  const addressLink = screen.getByRole("link", { name: profile.email });
  expect(addressLink.textContent).toBe(profile.email);
  expect(addressLink.getAttribute("href")).toBe(contactClosing.emailHref);
  expect(addressLink.querySelector("wbr")).not.toBeNull();
  expect(addressLink.hasAttribute("target")).toBe(false);
  expect(screen.getAllByRole("link")).toHaveLength(directButtons.length + 1);

  const row = screen.getByRole("list", { name: contactClosing.prompt });
  const links = within(row).getAllByRole("link");
  expect(links).toHaveLength(directButtons.length);
  expect(links.map((link) => link.textContent)).toEqual(["Email", "LinkedIn"]);
  expect(within(row).queryByRole("link", { name: profile.email })).toBeNull();
  expect(screen.getAllByRole("link", { name: "Email" })).toHaveLength(1);

  for (const { kind, label, accessibleName, href, external } of directButtons) {
    const link = within(row).getByRole("link", { name: accessibleName });
    expect(link.textContent).toBe(label);
    expect(link.getAttribute("href")).toBe(kind === "email" ? contactClosing.emailHref : href);
    if (external) {
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.getAttribute("rel")).toBe("noopener");
    } else {
      expect(link.hasAttribute("target")).toBe(false);
      expect(link.hasAttribute("rel")).toBe(false);
    }
    if (kind === "linkedin") {
      expect(link.querySelector("img")?.getAttribute("src")).toBe("/icons/InBug-White.png");
    }
  }
});
