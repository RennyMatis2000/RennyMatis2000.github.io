import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { education, profile, roles } from "../../content";
import { Background } from "./Background";

afterEach(cleanup);

test("Background renders both page-visible degrees with their GPA, commendations and dates, and no About intro", () => {
  render(<Background />);

  const educationRegion = screen.getByRole("region", { name: "Education" });
  const shown = education.filter((entry) => entry.showOnPage);
  const hidden = education.filter((entry) => !entry.showOnPage);

  expect(
    within(educationRegion)
      .getAllByRole("heading", { level: 4 })
      .map((heading) => heading.textContent),
  ).toEqual(shown.map(({ degree }) => degree));

  for (const degree of shown) {
    const entry = within(educationRegion).getByRole("heading", { level: 4, name: degree.degree }).closest("li");
    if (entry === null) throw new Error(`Missing degree ${degree.degree}`);
    expect(within(entry).getByText(degree.institution)).toBeTruthy();
    expect(within(entry).getByText(`GPA ${degree.gpa.value}/${degree.gpa.scale}`)).toBeTruthy();
    for (const honour of degree.honours) {
      expect(within(entry).getByText(honour)).toBeTruthy();
    }
    const times = entry.querySelectorAll("time");
    expect(Array.from(times, (time) => time.getAttribute("datetime"))).toEqual([
      degree.start,
      degree.end ?? degree.expected,
    ]);
  }

  for (const degree of hidden) {
    expect(screen.queryByText(degree.institution)).toBeNull();
    expect(screen.queryByText(degree.degree)).toBeNull();
  }
  for (const paragraph of profile.intro) {
    expect(screen.queryByText(paragraph)).toBeNull();
  }
});

test("Background renders every role from content newest first with title, organisation, summary and dates", () => {
  render(<Background />);

  const rolesRegion = screen.getByRole("region", { name: "Roles" });
  const headings = within(rolesRegion).getAllByRole("heading", { level: 4 });
  expect(headings.map((heading) => heading.textContent)).toEqual(roles.map(({ title }) => title));

  for (const role of roles) {
    const entry = within(rolesRegion).getByRole("heading", { level: 4, name: role.title }).closest("li");
    if (entry === null) throw new Error(`Missing role ${role.title}`);
    expect(within(entry).getByText(role.org)).toBeTruthy();
    expect(within(entry).getByText(role.summary)).toBeTruthy();
    const times = Array.from(entry.querySelectorAll("time"), (time) => time.getAttribute("datetime"));
    expect(times).toEqual(role.end === "present" ? [role.start] : [role.start, role.end]);
    if (role.end === "present") expect(within(entry).getByText(/Present/)).toBeTruthy();
  }
});

test("Background wraps Education and Roles in one two-column container with each role's place and dates under its title", () => {
  const { container } = render(<Background />);

  const educationRegion = screen.getByRole("region", { name: "Education" });
  const rolesRegion = screen.getByRole("region", { name: "Roles" });
  expect(educationRegion.parentElement).toBe(rolesRegion.parentElement);
  expect(educationRegion.parentElement?.parentElement).toBe(container.firstElementChild);
  expect(educationRegion.compareDocumentPosition(rolesRegion) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

  for (const role of roles) {
    const heading = within(rolesRegion).getByRole("heading", { level: 4, name: role.title });
    const dates = heading.parentElement?.querySelector("time")?.closest("p");
    const place = within(rolesRegion).getByText(role.org).closest("p");
    if (!dates || !place) throw new Error(`Missing place or dates for ${role.title}`);
    expect(dates.parentElement).toBe(place.parentElement);
    expect(place.compareDocumentPosition(dates) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(heading.compareDocumentPosition(place) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  }
});

test("every entry leads with its own symbol and every fact with a hidden glyph, leaving names as plain text", () => {
  render(<Background />);

  for (const name of ["Education", "Roles"]) {
    const heading = screen.getByRole("heading", { level: 3, name });
    expect(heading.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  }
  const entries = [...education.filter((entry) => entry.showOnPage), ...roles];
  const symbols = screen
    .getAllByRole("heading", { level: 4 })
    .map((heading) => heading.closest("li")?.firstElementChild?.querySelector("svg")?.innerHTML);
  expect(symbols).toHaveLength(entries.length);
  expect(new Set(symbols).size).toBe(new Set(entries.map(({ symbol }) => symbol)).size);
  for (const svg of document.querySelectorAll("svg")) {
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.getAttribute("focusable")).toBe("false");
  }
  const rolesRegion = screen.getByRole("region", { name: "Roles" });
  for (const role of roles) {
    const place = within(rolesRegion).getByText(role.org).closest("p");
    expect(place?.querySelector("svg")).not.toBeNull();
  }
});
