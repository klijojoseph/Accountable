import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthGate } from "./AuthGate";

// The Supabase client is set per test: null is local mode, an object is a Supabase build.
const state = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("./supabase", () => ({
  get supabase() {
    return state.client;
  },
  accessToken: async () => null,
  signOut: async () => {},
}));

interface FakeClient {
  auth: {
    getSession: ReturnType<typeof vi.fn>;
    onAuthStateChange: ReturnType<typeof vi.fn>;
    signInWithPassword: ReturnType<typeof vi.fn>;
  };
  listeners: Array<(event: string, session: unknown) => void>;
}

function fakeClient(session: unknown): FakeClient {
  const client: FakeClient = {
    listeners: [],
    auth: {
      getSession: vi.fn(async () => ({ data: { session } })),
      onAuthStateChange: vi.fn((listener: (event: string, session: unknown) => void) => {
        client.listeners.push(listener);
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      }),
      signInWithPassword: vi.fn(async () => ({ error: null })),
    },
  };
  return client;
}

beforeEach(() => {
  state.client = null;
});

describe("AuthGate", () => {
  it("shows the app without sign-in in local mode", () => {
    render(
      <AuthGate>
        <p>The app</p>
      </AuthGate>,
    );
    expect(screen.getByText("The app")).toBeInTheDocument();
    expect(screen.queryByLabelText("Email")).not.toBeInTheDocument();
  });

  it("shows the sign-in screen when nobody is signed in", async () => {
    state.client = fakeClient(null);
    render(
      <AuthGate>
        <p>The app</p>
      </AuthGate>,
    );
    expect(await screen.findByLabelText("Email")).toBeInTheDocument();
    expect(screen.queryByText("The app")).not.toBeInTheDocument();
  });

  it("shows the app when a session exists", async () => {
    state.client = fakeClient({ access_token: "token" });
    render(
      <AuthGate>
        <p>The app</p>
      </AuthGate>,
    );
    expect(await screen.findByText("The app")).toBeInTheDocument();
  });

  it("opens the app once the person signs in", async () => {
    const client = fakeClient(null);
    state.client = client;
    render(
      <AuthGate>
        <p>The app</p>
      </AuthGate>,
    );
    fireEvent.change(await screen.findByLabelText("Email"), { target: { value: "dana@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "a-good-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() =>
      expect(client.auth.signInWithPassword).toHaveBeenCalledWith({
        email: "dana@example.com",
        password: "a-good-password",
      }),
    );
    client.listeners.forEach((listener) => listener("SIGNED_IN", { access_token: "token" }));
    expect(await screen.findByText("The app")).toBeInTheDocument();
  });

  it("shows the sign-in screen again when the session ends", async () => {
    const client = fakeClient({ access_token: "token" });
    state.client = client;
    render(
      <AuthGate>
        <p>The app</p>
      </AuthGate>,
    );
    await screen.findByText("The app");
    client.listeners.forEach((listener) => listener("SIGNED_OUT", null));
    expect(await screen.findByLabelText("Email")).toBeInTheDocument();
  });
});
