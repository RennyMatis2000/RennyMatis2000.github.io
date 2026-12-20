import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import { ContactButtonLink } from "./ContactButtonLink";

afterEach(cleanup);

describe("ContactButtonLink", () => {
  test.each([
    {
      kind: "email",
      href: "#email",
      label: "Email",
      accessibleName: "Email",
      external: false,
    },
    {
      kind: "linkedin",
      href: "https://linkedin.com/in/example",
      label: "LinkedIn",
      accessibleName: "LinkedIn (opens in a new tab)",
      external: true,
    },
    {
      kind: "github",
      href: "https://github.com/example",
      label: "GitHub",
      accessibleName: "GitHub (opens in a new tab)",
      external: true,
    },
    {
      kind: "resume",
      href: "/resume.pdf",
      label: "Resume",
      accessibleName: "Resume (PDF)",
      external: false,
    },
  ] as const)(
    "renders $label visibly with accessible name $accessibleName and external=$external",
    ({ kind, href, label, accessibleName, external }) => {
      render(
        <ContactButtonLink
          kind={kind}
          href={href}
          label={label}
          accessibleName={accessibleName}
          external={external}
          className="btn"
          iconClassName="icon"
        />,
      );
      const link = screen.getByRole("link", { name: accessibleName });
      expect(link.getAttribute("href")).toBe(href);
      expect(link.textContent).toBe(label);
      expect(link.querySelector(".icon")?.getAttribute("aria-hidden")).toBe("true");
      expect(link.querySelector("[data-link-arrow]")?.getAttribute("data-link-arrow")).toBe(
        kind === "email" ? undefined : "out",
      );
      if (external) {
        expect(link.getAttribute("target")).toBe("_blank");
        expect(link.getAttribute("rel")).toBe("noopener");
      } else {
        expect(link.hasAttribute("target")).toBe(false);
        expect(link.hasAttribute("rel")).toBe(false);
      }
    },
  );

  test.each([
    { label: "", accessibleName: "Email" },
    { label: "   ", accessibleName: "Email" },
    { label: "Email", accessibleName: "" },
    { label: "Email", accessibleName: "   " },
  ])("refuses blank label or accessibleName (%j)", ({ label, accessibleName }) => {
    expect(() =>
      render(
        <ContactButtonLink
          kind="email"
          href="#email"
          label={label}
          accessibleName={accessibleName}
          className="btn"
          iconClassName="icon"
        />,
      ),
    ).toThrow("must have both a visible label and an accessible name");
  });
});
