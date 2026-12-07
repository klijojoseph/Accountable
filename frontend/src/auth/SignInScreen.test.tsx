import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SignInScreen, type SignInResult } from "./SignInScreen";

function renderScreen(result: SignInResult = "ok") {
  const signIn = vi.fn<(email: string, password: string) => Promise<SignInResult>>(async () => result);
  render(<SignInScreen signIn={signIn} />);
  return signIn;
}

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe("SignInScreen", () => {
  it("shows an Email field, a Password field and a Sign in button", () => {
    renderScreen();
    expect(screen.getByLabelText("Email")).toHaveAttribute("type", "email");
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
  });

  it("passes the email and password to sign-in", async () => {
    const signIn = renderScreen();
    fill("Email", "dana@example.com");
    fill("Password", "a-good-password");
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(signIn).toHaveBeenCalledWith("dana@example.com", "a-good-password"));
  });

  it("shows the message when the email or password is not right", async () => {
    renderScreen("wrong");
    fill("Email", "dana@example.com");
    fill("Password", "not-the-password");
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("Email or password is not right.")).toBeInTheDocument();
  });

  it("says when sign-in cannot be reached", async () => {
    renderScreen("unreachable");
    fill("Email", "dana@example.com");
    fill("Password", "a-good-password");
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText(/Could not reach sign-in/)).toBeInTheDocument();
  });

  it("asks for an email address and a password before it tries to sign in", async () => {
    const signIn = renderScreen();
    fill("Email", "not an email");
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("Enter a valid email address.")).toBeInTheDocument();
    expect(screen.getByText("Enter your password.")).toBeInTheDocument();
    expect(signIn).not.toHaveBeenCalled();
  });
});
