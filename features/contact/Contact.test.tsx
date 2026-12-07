import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { contactChannels, contactFacts, contactLinks, contactSignOff, profile } from "../../content";
import { Contact } from "./Contact";

afterEach(cleanup);

test("Contact shows the address, the email link and every channel from content", () => {
  render(<Contact />);

  expect(screen.getByRole("heading", { level: 1, name: "Contact" })).toBeTruthy();
  expect(screen.getByText(contactSignOff)).toBeTruthy();
  expect(screen.getByText(profile.email)).toBeTruthy();
  expect(screen.getAllByRole("link")).toHaveLength(1 + contactChannels.length);

  const emailMe = screen.getByRole("link", { name: contactLinks.emailMe.name });
  expect(emailMe.getAttribute("href")).toBe(contactLinks.emailMe.href);
  expect(emailMe.hasAttribute("target")).toBe(false);

  const links = new Map<string, HTMLElement>();
  for (const { kind, name, href, external, note } of contactChannels) {
    const link = screen.getByRole("link", {
      name: `${name}, ${note}${external ? " (opens in a new tab)" : ""}`,
    });
    expect(link.getAttribute("href")).toBe(href);
    expect(link.getAttribute("target")).toBe(external ? "_blank" : null);
    expect(link.getAttribute("rel")).toBe(external ? "noopener" : null);
    expect(link.textContent).toContain(name);
    expect(link.textContent).toContain(note);
    expect(link.querySelector("svg[data-external]") !== null).toBe(external);
    links.set(kind, link);
  }

  for (const [kind, mark] of [
    ["github", "/icons/github-white.svg"],
    ["linkedin", "/icons/InBug-White.png"],
  ] as const) {
    const images = links.get(kind)?.querySelectorAll("img") ?? [];
    expect(Array.from(images, (image) => image.getAttribute("src"))).toEqual([mark]);
  }
});

test("Contact lists each detail from content", () => {
  render(<Contact />);

  const details = screen.getByRole("region", { name: "Details" });
  const terms = within(details).getAllByRole("term");
  expect(terms.map((term) => term.textContent)).toEqual(contactFacts.map(({ term }) => term));
  for (const { detail } of contactFacts) expect(within(details).getByText(detail)).toBeTruthy();
  expect(within(details).getByText(profile.location)).toBeTruthy();
});
