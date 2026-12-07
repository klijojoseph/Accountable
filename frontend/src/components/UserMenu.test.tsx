import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "../testing/harness";
import { initialsOf, UserMenu } from "./UserMenu";

// The Supabase client is set per test: null is local mode (no sign-in), an object is a Supabase build.
const state = vi.hoisted(() => ({ client: null as unknown, signOut: vi.fn(async () => {}) }));
vi.mock("../auth/supabase", () => ({
  get supabase() {
    return state.client;
  },
  accessToken: async () => null,
  signOut: () => state.signOut(),
}));

const EMAIL = "dana@example.com";

function renderMenu() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <UserMenu />
    </QueryClientProvider>,
  );
}

async function openMenu() {
  fireEvent.click(await screen.findByRole("button", { name: `Account menu for ${EMAIL}` }));
  return screen.getByRole("menu", { name: "Account" });
}

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  state.client = null;
  state.signOut.mockClear();
  mockApi({});
});

describe("initialsOf", () => {
  it("takes the first letters of the first two parts of the email address", () => {
    expect(initialsOf("dana.okafor@example.com")).toBe("DO");
    expect(initialsOf("ada_lovelace-x@example.com")).toBe("AL");
  });

  it("takes the first two letters of a single part", () => {
    expect(initialsOf("tester@example.com")).toBe("TE");
    expect(initialsOf("@example.com")).toBe("?");
  });
});

describe("UserMenu", () => {
  it("shows the initials, and the email at the top of the menu when it opens", async () => {
    renderMenu();
    const button = await screen.findByRole("button", { name: `Account menu for ${EMAIL}` });
    expect(button).toHaveTextContent("DA");
    expect(button).toHaveAttribute("aria-expanded", "false");

    const menu = await openMenu();
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(menu).toHaveTextContent(EMAIL);
  });

  it("offers Light, Dark and System, with the current choice marked", async () => {
    renderMenu();
    const menu = await openMenu();
    expect(screen.getByRole("menuitemradio", { name: "Light" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("menuitemradio", { name: "Dark" })).toHaveAttribute("aria-checked", "false");
    expect(screen.getByRole("menuitemradio", { name: "System" })).toHaveAttribute("aria-checked", "false");
    expect(menu).toBeInTheDocument();
  });

  it("switches the page to the chosen theme and remembers it", async () => {
    renderMenu();
    await openMenu();
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Dark" }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(screen.getByRole("menuitemradio", { name: "Dark" })).toHaveAttribute("aria-checked", "true");
    expect(localStorage.getItem("accountable-theme")).toBe("dark");
  });

  it("remembers System as a choice", async () => {
    renderMenu();
    await openMenu();
    fireEvent.click(screen.getByRole("menuitemradio", { name: "System" }));
    expect(localStorage.getItem("accountable-theme")).toBe("system");
  });

  it("starts with the stored choice marked", async () => {
    localStorage.setItem("accountable-theme", "dark");
    renderMenu();
    await openMenu();
    expect(screen.getByRole("menuitemradio", { name: "Dark" })).toHaveAttribute("aria-checked", "true");
  });

  it("does not offer Sign out in local mode, where there is no sign-in", async () => {
    renderMenu();
    await openMenu();
    expect(screen.queryByRole("menuitem", { name: "Sign out" })).not.toBeInTheDocument();
  });

  it("signs out when Sign out is chosen", async () => {
    state.client = {};
    renderMenu();
    await openMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: "Sign out" }));
    await waitFor(() => expect(state.signOut).toHaveBeenCalledTimes(1));
  });

  it("closes on Escape and returns the focus to the button", async () => {
    renderMenu();
    const menu = await openMenu();
    fireEvent.keyDown(menu, { key: "Escape" });
    expect(screen.queryByRole("menu", { name: "Account" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: `Account menu for ${EMAIL}` })).toHaveFocus();
  });

  it("closes on a click outside the menu", async () => {
    renderMenu();
    await openMenu();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("menu", { name: "Account" })).not.toBeInTheDocument();
  });

  it("stays open for a click inside the menu", async () => {
    renderMenu();
    const menu = await openMenu();
    fireEvent.mouseDown(menu);
    expect(screen.getByRole("menu", { name: "Account" })).toBeInTheDocument();
  });
});
