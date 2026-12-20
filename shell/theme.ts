/** The two page themes supported by `styles/tokens.css`. */
export type Theme = "light" | "dark";

/** The `localStorage` key holding a visitor's chosen theme. */
export const themeStorageKey = "theme";

const darkQuery = "(prefers-color-scheme: dark)";

/**
 * Tiny inline script placed in `<head>` so a saved or system theme lands on `<html>` before first paint, preventing
 * a light-mode flash on return visits while staying well inside the script budget.
 */
export const themeInitScript =
  '(()=>{var t;try{t=localStorage.getItem("theme")}catch{}if(t!=="light"&&t!=="dark")t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t})();';

function isTheme(value: string | null | undefined): value is Theme {
  return value === "light" || value === "dark";
}

/** Reads the visitor's saved theme choice, or `undefined` when none is saved or storage is unavailable. */
export function readStoredTheme(): Theme | undefined {
  try {
    const stored = localStorage.getItem(themeStorageKey);
    return isTheme(stored) ? stored : undefined;
  } catch {
    return undefined;
  }
}

/** Reads the device's current `prefers-color-scheme` preference. */
export function systemTheme(): Theme {
  return typeof matchMedia === "function" && matchMedia(darkQuery).matches ? "dark" : "light";
}

/** Reads the theme currently active on `<html>`, falling back to storage and then the system preference. */
export function currentTheme(): Theme {
  const active = document.documentElement.dataset.theme;
  if (isTheme(active)) return active;
  return readStoredTheme() ?? systemTheme();
}

const listeners = new Set<() => void>();
let explicitChoice: Theme | undefined;

function notify(): void {
  for (const listener of listeners) listener();
}

/** Applies `theme` to `<html>` without persisting it to storage. */
export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  notify();
}

/** Applies `theme` to `<html>` and saves it so return visits paint directly in that theme. */
export function saveTheme(theme: Theme): void {
  explicitChoice = theme;
  try {
    localStorage.setItem(themeStorageKey, theme);
  } catch {
    applyTheme(theme);
    return;
  }
  applyTheme(theme);
}

/** Subscribes a React store consumer to explicit theme toggles and system theme changes when nothing is stored. */
export function subscribeTheme(onStoreChange: () => void): () => void {
  listeners.add(onStoreChange);
  if (typeof matchMedia !== "function") {
    return () => {
      listeners.delete(onStoreChange);
    };
  }
  const media = matchMedia(darkQuery);
  const handle = (event: MediaQueryListEvent): void => {
    if (explicitChoice !== undefined || readStoredTheme() !== undefined) return;
    applyTheme(event.matches ? "dark" : "light");
  };
  media.addEventListener("change", handle);
  return () => {
    listeners.delete(onStoreChange);
    media.removeEventListener("change", handle);
  };
}
