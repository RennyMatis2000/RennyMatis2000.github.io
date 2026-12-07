import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import { IconLink } from "./IconLink";
import { EmailIcon, ResumeIcon } from "./icons";

afterEach(() => {
  cleanup();
});

describe("IconLink", () => {
  test.each([
    { label: "Résumé (PDF)", icon: <ResumeIcon /> },
    { label: "Email", icon: <EmailIcon /> },
    { label: "GitHub", icon: <svg role="img" aria-label="GitHub mark" /> },
  ])("is named $label and nothing else", ({ label, icon }) => {
    render(<IconLink className="link" href="/somewhere" label={label} icon={icon} />);
    const link = screen.getByRole("link", { name: label });
    expect(link.getAttribute("href")).toBe("/somewhere");
    expect(screen.queryByRole("img")).toBeNull();
  });

  test.each(["", "   "])("refuses the blank label %j", (label) => {
    expect(() => render(<IconLink className="link" href="/somewhere" label={label} icon={<EmailIcon />} />)).toThrow(
      "has no accessible name",
    );
  });
});
