import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { applyTheme, onSystemThemeChange, resolveTheme, saveTheme, storedTheme, THEME_STORAGE_KEY } from "./theme";

/** A device whose light or dark setting the test controls, with a way to change it while the page is open. */
function stubDeviceTheme(dark: boolean) {
  let matches = dark;
  const listeners = new Set<() => void>();
  vi.stubGlobal("matchMedia", (query: string) => ({
    get matches() {
      return query === "(prefers-color-scheme: dark)" ? matches : false;
    },
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  }));
  return {
    change(nowDark: boolean) {
      matches = nowDark;
      listeners.forEach((listener) => listener());
    },
    listenerCount: () => listeners.size,
  };
}

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete document.documentElement.dataset.theme;
});

describe("storedTheme", () => {
  it("is light when nothing is stored", () => {
    expect(storedTheme()).toBe("light");
  });

  it("reads each stored choice", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "dark");
    expect(storedTheme()).toBe("dark");
    localStorage.setItem(THEME_STORAGE_KEY, "system");
    expect(storedTheme()).toBe("system");
  });

  it("ignores an unknown stored value and uses light", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "sepia");
    expect(storedTheme()).toBe("light");
  });

  it("uses light when storage throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("storage blocked");
    });
    expect(storedTheme()).toBe("light");
  });
});

describe("resolveTheme", () => {
  it("shows light and dark as chosen, whatever the device says", () => {
    stubDeviceTheme(true);
    expect(resolveTheme("light")).toBe("light");
    stubDeviceTheme(false);
    expect(resolveTheme("dark")).toBe("dark");
  });

  it("system follows a dark device", () => {
    stubDeviceTheme(true);
    expect(resolveTheme("system")).toBe("dark");
  });

  it("system follows a light device", () => {
    stubDeviceTheme(false);
    expect(resolveTheme("system")).toBe("light");
  });

  it("system is light when the browser cannot tell", () => {
    vi.stubGlobal("matchMedia", undefined);
    expect(resolveTheme("system")).toBe("light");
  });
});

describe("applyTheme and saveTheme", () => {
  it("sets data-theme on the html element", () => {
    applyTheme("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
    applyTheme("light");
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("applies the device's setting for system", () => {
    stubDeviceTheme(true);
    applyTheme("system");
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("writes the choice so a later read gets it back", () => {
    saveTheme("system");
    expect(storedTheme()).toBe("system");
  });

  it("does not throw when storage is blocked", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("storage blocked");
    });
    expect(() => saveTheme("dark")).not.toThrow();
  });
});

describe("onSystemThemeChange", () => {
  it("calls the listener when the device's setting changes, and stops after it is unsubscribed", () => {
    const device = stubDeviceTheme(false);
    const listener = vi.fn();
    const stop = onSystemThemeChange(listener);
    device.change(true);
    expect(listener).toHaveBeenCalledTimes(1);
    stop();
    expect(device.listenerCount()).toBe(0);
  });

  it("does nothing when the browser cannot tell", () => {
    vi.stubGlobal("matchMedia", undefined);
    expect(() => onSystemThemeChange(() => {})()).not.toThrow();
  });
});

describe("system follows the device", () => {
  it("switches the page as soon as the device's setting changes", () => {
    const device = stubDeviceTheme(false);
    applyTheme("system");
    const stop = onSystemThemeChange(() => applyTheme("system"));
    device.change(true);
    expect(document.documentElement.dataset.theme).toBe("dark");
    device.change(false);
    expect(document.documentElement.dataset.theme).toBe("light");
    stop();
  });
});

describe("the page's early script", () => {
  it("uses the same storage key as theme.ts", () => {
    const html = readFileSync(path.join(import.meta.dirname, "..", "index.html"), "utf8");
    expect(html).toContain(`localStorage.getItem("${THEME_STORAGE_KEY}")`);
  });

  it("also handles the system choice", () => {
    const html = readFileSync(path.join(import.meta.dirname, "..", "index.html"), "utf8");
    expect(html).toContain('choice === "system"');
  });
});
