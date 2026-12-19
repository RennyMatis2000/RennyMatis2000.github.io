import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import { Fact, formatFactValue } from "./Fact";

afterEach(() => {
  cleanup();
});

describe("formatFactValue", () => {
  test.each([
    { value: 6470, expected: "6,470" },
    { value: 5835, expected: "5,835" },
    { value: 680, expected: "680" },
    { value: 16, expected: "16" },
  ])("formats $value as $expected", ({ value, expected }) => {
    expect(formatFactValue(value)).toBe(expected);
  });
});

describe("Fact", () => {
  test("renders a formatted linked claim when source is given", () => {
    render(
      <Fact
        value={6470}
        label="exoplanet records across 5 tables narrowed to 21 candidates and 5 ready to observe"
        source="https://github.com/example/repo/blob/main/docs/data-audit.md"
        className="fact-link"
      />,
    );
    const link = screen.getByRole("link", {
      name: "6,470 exoplanet records across 5 tables narrowed to 21 candidates and 5 ready to observe",
    });
    expect(link.getAttribute("href")).toBe("https://github.com/example/repo/blob/main/docs/data-audit.md");
    expect(link.className).toBe("fact-link");
  });

  test("renders a formatted plain-text claim with no link when source is undefined", () => {
    render(
      <Fact
        value={680}
        label="incomplete records excluded rather than filled with guessed values"
        source={undefined}
        className="fact-plain"
      />,
    );
    expect(screen.queryByRole("link")).toBeNull();
    expect(
      screen.getByText("incomplete records excluded rather than filled with guessed values", { exact: false })
        .textContent,
    ).toBe("680 incomplete records excluded rather than filled with guessed values");
  });
});
