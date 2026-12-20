import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";
import { profile } from "../../content";
import { CopyEmail } from "./CopyEmail";

const address = profile.email;

function stubClipboard(writeText: ((text: string) => Promise<void>) | undefined) {
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: writeText === undefined ? undefined : { writeText },
  });
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  Reflect.deleteProperty(navigator, "clipboard");
});

test("the static HTML has no Copy button, since it needs script", () => {
  expect(renderToString(<CopyEmail address={address} />)).toBe("");
});

test("Copy puts the address on the clipboard, says so, and returns to Copy after two seconds", async () => {
  const writeText = vi.fn(() => Promise.resolve());
  stubClipboard(writeText);
  vi.useFakeTimers();
  render(<CopyEmail address={address} />);
  const button = screen.getByRole("button", { name: "Copy email address" });
  expect(button.textContent).toBe("Copy");
  expect(screen.getByRole("status").textContent).toBe("");

  await act(async () => {
    fireEvent.click(button);
    await Promise.resolve();
  });
  expect(writeText).toHaveBeenCalledExactlyOnceWith(address);
  expect(button.textContent).toBe("Copied");
  expect(screen.getByRole("status").textContent).toBe("Email address copied");

  act(() => {
    vi.advanceTimersByTime(2000);
  });
  expect(button.textContent).toBe("Copy");
  expect(screen.getByRole("status").textContent).toBe("");
});

test.each([
  ["refuses", () => Promise.reject(new Error("denied"))],
  ["is missing", undefined],
] as const)("when the clipboard %s, the button says the copy failed", async (_, writeText) => {
  stubClipboard(writeText);
  render(<CopyEmail address={address} />);
  const button = screen.getByRole("button", { name: "Copy email address" });
  await act(async () => {
    fireEvent.click(button);
    await Promise.resolve();
  });
  await vi.waitFor(() => expect(button.textContent).toBe("Copy failed"));
  expect(screen.getByRole("status").textContent).toBe("The email address could not be copied");
});
