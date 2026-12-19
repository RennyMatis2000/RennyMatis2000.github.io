import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { contactButtons, copyrightLine, profile, sections } from "../content";
import { Footer } from "./Footer";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test.each(["#", "/#"] as const)(
  "with base %s, the footer renders the name, section links and all contact destinations",
  (base) => {
    render(<Footer base={base} />);
    const footer = screen.getByRole("contentinfo");
    const [intro, ...linked] = sections;

    expect(within(footer).getByRole("link", { name: profile.name }).getAttribute("href")).toBe(`${base}${intro.id}`);

    const nav = within(footer).getByRole("navigation", { name: "Footer" });
    expect(within(nav).getAllByRole("link")).toHaveLength(linked.length);
    for (const { id, label } of linked) {
      expect(within(nav).getByRole("link", { name: label }).getAttribute("href")).toBe(`${base}${id}`);
    }

    const contacts = within(footer).getByRole("list", { name: "Contact links" });
    for (const { accessibleName, href } of contactButtons) {
      expect(within(contacts).getByRole("link", { name: accessibleName }).getAttribute("href")).toBe(href);
    }
    expect(within(footer).getAllByRole("link")).toHaveLength(linked.length + 1 + contactButtons.length);
    expect(within(footer).getByText(copyrightLine)).toBeTruthy();
  },
);

test("footer section links move keyboard focus to the target section's heading without preventing default", () => {
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    callback(0);
    return 1;
  });
  const [intro, ...linked] = sections;
  render(
    <>
      <section id={intro.id}>
        <h1 tabIndex={-1}>{profile.name}</h1>
      </section>
      {linked.map(({ id, label }) => (
        <section key={id} id={id}>
          <h2 tabIndex={-1}>{label}</h2>
        </section>
      ))}
      <Footer base="#" />
    </>,
  );
  const footer = screen.getByRole("contentinfo");
  const nav = within(footer).getByRole("navigation", { name: "Footer" });

  for (const { label } of linked) {
    const link = within(nav).getByRole("link", { name: label });
    const notCancelled = fireEvent.click(link);
    expect(notCancelled).toBe(true);
    expect(document.activeElement).toBe(screen.getByRole("heading", { level: 2, name: label }));
  }

  const nameLink = within(footer).getByRole("link", { name: profile.name });
  expect(fireEvent.click(nameLink)).toBe(true);
  expect(document.activeElement).toBe(screen.getByRole("heading", { level: 1, name: profile.name }));
});

test("SectionLink does not move focus on modified, non-primary, or prevented clicks", () => {
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    callback(0);
    return 1;
  });
  render(
    <>
      <section id="background">
        <h2 tabIndex={-1}>Background</h2>
      </section>
      <Footer base="#" />
    </>,
  );
  const link = within(screen.getByRole("navigation", { name: "Footer" })).getByRole("link", { name: "Background" });
  const heading = screen.getByRole("heading", { level: 2, name: "Background" });

  for (const init of [
    { ctrlKey: true },
    { metaKey: true },
    { shiftKey: true },
    { altKey: true },
    { button: 1 },
    { button: 2 },
  ]) {
    link.focus();
    fireEvent.click(link, init);
    expect(document.activeElement).not.toBe(heading);
  }

  link.addEventListener("click", (event) => event.preventDefault(), { once: true });
  link.focus();
  fireEvent.click(link);
  expect(document.activeElement).not.toBe(heading);
});
