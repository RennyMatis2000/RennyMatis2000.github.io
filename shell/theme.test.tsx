import { runInNewContext } from "node:vm";
import { afterEach, describe, expect, test, vi } from "vitest";
import { saveTheme, themeInitScript, themeStorageKey } from "./theme";

function runHeadScript(matchesDark: boolean): void {
  const matchMedia = () => ({
    matches: matchesDark,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  });
  runInNewContext(themeInitScript, {
    document,
    localStorage,
    matchMedia,
    window: { matchMedia },
  });
}

afterEach(() => {
  delete document.documentElement.dataset.theme;
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("the head theme script", () => {
  test.each([
    { stored: null, prefersDark: false, expected: "light" },
    { stored: null, prefersDark: true, expected: "dark" },
    { stored: "dark", prefersDark: false, expected: "dark" },
    { stored: "light", prefersDark: true, expected: "light" },
    { stored: "sepia", prefersDark: true, expected: "dark" },
    { stored: "sepia", prefersDark: false, expected: "light" },
  ])(
    "sets data-theme=$expected when stored=$stored and prefersDark=$prefersDark",
    ({ stored, prefersDark, expected }) => {
      if (stored !== null) localStorage.setItem(themeStorageKey, stored);
      runHeadScript(prefersDark);
      expect(document.documentElement.dataset.theme).toBe(expected);
    },
  );

  test("falls back to the system theme when localStorage throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("storage blocked");
    });
    runHeadScript(true);
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  test("saveTheme updates the root attribute and localStorage together", () => {
    saveTheme("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem(themeStorageKey)).toBe("dark");
  });

  test("keeps an explicit choice when localStorage is blocked and the system theme changes", async () => {
    vi.resetModules();
    const fresh = await import("./theme");
    const mediaListeners = new Set<(event: { readonly matches: boolean }) => void>();
    vi.stubGlobal("matchMedia", () => ({
      matches: false,
      addEventListener: (_type: string, listener: (event: { readonly matches: boolean }) => void) => {
        mediaListeners.add(listener);
      },
      removeEventListener: (_type: string, listener: (event: { readonly matches: boolean }) => void) => {
        mediaListeners.delete(listener);
      },
    }));
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("storage blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("storage blocked");
    });

    const fireSystemTheme = (matchesDark: boolean): void => {
      for (const listener of mediaListeners) listener({ matches: matchesDark });
    };

    const onChange = vi.fn();
    const unsubscribe = fresh.subscribeTheme(onChange);
    try {
      fireSystemTheme(true);
      expect(document.documentElement.dataset.theme).toBe("dark");

      fresh.saveTheme("light");
      expect(document.documentElement.dataset.theme).toBe("light");

      fireSystemTheme(true);
      expect(document.documentElement.dataset.theme).toBe("light");
    } finally {
      unsubscribe();
      vi.unstubAllGlobals();
    }
  });
});
