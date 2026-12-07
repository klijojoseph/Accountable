/** The mode the page shows. The CSS in index.css has a block for each. */
export type Theme = "light" | "dark";

/** What the person chose in the user menu. System follows the device's own setting. */
export type ThemeChoice = "light" | "dark" | "system";

/** The key the choice is stored under. index.html reads the same key before the app loads, so keep them equal. */
export const THEME_STORAGE_KEY = "accountable-theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

/** The stored choice. Light when nothing valid is stored, or when the browser blocks storage. */
export function storedTheme(): ThemeChoice {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return stored === "dark" || stored === "system" ? stored : "light";
  } catch {
    return "light";
  }
}

/** The mode a choice shows now. System reads the device's setting. */
export function resolveTheme(choice: ThemeChoice): Theme {
  if (choice !== "system") return choice;
  return window.matchMedia?.(DARK_QUERY).matches ? "dark" : "light";
}

/** Switches the page to the chosen mode. The CSS reads the attribute on <html>. */
export function applyTheme(choice: ThemeChoice): void {
  document.documentElement.dataset.theme = resolveTheme(choice);
}

/** Calls `listener` when the device's light or dark setting changes. Returns a function that stops listening. */
export function onSystemThemeChange(listener: () => void): () => void {
  const query = window.matchMedia?.(DARK_QUERY);
  if (!query) return () => {};
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

/** Remembers the choice for later visits. If storage is blocked, the choice lasts until the page reloads. */
export function saveTheme(choice: ThemeChoice): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, choice);
  } catch {
    // Storage is blocked: nothing to save.
  }
}
