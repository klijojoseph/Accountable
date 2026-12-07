import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api";
import { signOut, supabase } from "../auth/supabase";
import { applyTheme, onSystemThemeChange, saveTheme, storedTheme, type ThemeChoice } from "../theme";

const CHOICES: { value: ThemeChoice; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

/** Two letters from the email address: the first letter of its first two parts, such as "DO" for dana.okafor@example.com. */
export function initialsOf(email: string): string {
  const parts = (email.split("@")[0] ?? "").split(/[._-]+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[1][0] : (parts[0] ?? "").slice(0, 2);
  return letters.toUpperCase() || "?";
}

/** The round button under the initials, with the email, the theme choice and Sign out. */
export function UserMenu() {
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<ThemeChoice>(storedTheme);
  const menuRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const { data: me } = useQuery({ queryKey: ["me"], queryFn: () => api.get<{ email: string }>("/api/me") });

  useEffect(() => {
    applyTheme(choice);
    saveTheme(choice);
    if (choice !== "system") return;
    return onSystemThemeChange(() => applyTheme("system"));
  }, [choice]);

  // While the menu is open, a click outside it or Escape closes it. The listeners sit on the document.
  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!me) return null;

  return (
    <div className="user-menu" ref={menuRef}>
      <button
        ref={buttonRef}
        type="button"
        className="user-menu-button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account menu for ${me.email}`}
        onClick={() => setOpen((isOpen) => !isOpen)}
      >
        {initialsOf(me.email)}
      </button>
      {open ? (
        <div className="user-menu-panel" role="menu" aria-label="Account">
          <p className="user-menu-email">{me.email}</p>
          <div role="group" aria-label="Theme" className="user-menu-theme">
            <span className="user-menu-heading">Theme</span>
            {CHOICES.map((option) => (
              <button
                key={option.value}
                type="button"
                role="menuitemradio"
                aria-checked={choice === option.value}
                className="user-menu-item"
                onClick={() => setChoice(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
          {supabase ? (
            <button type="button" role="menuitem" className="user-menu-item" onClick={() => void signOut()}>
              Sign out
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
