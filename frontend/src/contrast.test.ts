import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Checks the text colour tokens in index.css against WCAG AA: 4.5:1 for text.
 * It reads the stylesheet, so the test uses the real values and cannot drift from them.
 */

const css = readFileSync(path.join(import.meta.dirname, "index.css"), "utf8");

type Mode = "light" | "dark";
type Rgba = { r: number; g: number; b: number; a: number };
type Tokens = Record<string, string>;

interface TextPair {
  name: string;
  text: string;
  background: string;
}

/** The custom properties declared in one block of index.css, such as `:root`. */
function declarations(selector: string): Tokens {
  const start = css.indexOf(`${selector} {`);
  const body = css.slice(css.indexOf("{", start) + 1, css.indexOf("}", start));
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}

const LIGHT: Tokens = declarations(":root");
const DARK: Tokens = { ...LIGHT, ...declarations('[data-theme="dark"]') };
const TOKENS: Record<Mode, Tokens> = { light: LIGHT, dark: DARK };

/** Text pairs from the palette. Each one must meet 4.5:1 in both modes, except the known shortfalls below. */
const TEXT_PAIRS: TextPair[] = [
  { name: "ink on page", text: "ink", background: "page" },
  { name: "ink on panel", text: "ink", background: "panel" },
  { name: "muted on page", text: "muted", background: "page" },
  { name: "muted on panel", text: "muted", background: "panel" },
  { name: "link blue on panel", text: "blue", background: "panel" },
  { name: "error text on panel", text: "alert-text", background: "panel" },
  { name: "error text on raised", text: "alert-text", background: "raised" },
  { name: "button text on ink", text: "on-ink", background: "ink" },
  { name: "danger button text on raspberry", text: "on-accent", background: "rasp" },
  { name: "chart label on panel", text: "chart-tick", background: "panel" },
  { name: "won column text", text: "won-text", background: "won-tint" },
  { name: "won column accent text", text: "won-accent", background: "won-tint" },
  { name: "won column total", text: "won-strong", background: "won-tint" },
  { name: "dialog text on raised", text: "ink", background: "raised" },
  { name: "dialog note on raised", text: "muted", background: "raised" },
  { name: "tooltip value on panel", text: "green", background: "panel" },
  { name: "new pill text on cerulean", text: "stage-new-text", background: "stage-new" },
  { name: "qualified pill text on sea green", text: "stage-qualified-text", background: "stage-qualified" },
  { name: "proposal pill text on marigold", text: "stage-proposal-text", background: "stage-proposal" },
  { name: "negotiation pill text on coral", text: "stage-negotiation-text", background: "stage-negotiation" },
  { name: "won pill text on won", text: "stage-won-text", background: "stage-won" },
  { name: "lost pill text on raspberry", text: "stage-lost-text", background: "stage-lost" },
];

/**
 * Pairs that fail AA today, by mode. They are recorded here, not changed, because the brand palette is
 * the product owner's decision (see docs/STATUS.md). Light mode must stay as it is. The dark-mode entry
 * is the same Raspberry button as in light, so it is an open decision too, not a dark-only tweak.
 */
const KNOWN_SHORTFALLS: Record<Mode, Set<string>> = {
  light: new Set([
    "link blue on panel",
    "error text on panel",
    "error text on raised",
    "danger button text on raspberry",
    "new pill text on cerulean",
    "lost pill text on raspberry",
    "tooltip value on panel",
  ]),
  dark: new Set(["danger button text on raspberry", "new pill text on cerulean", "lost pill text on raspberry"]),
};

function resolve(value: string, tokens: Tokens): string {
  const reference = /^var\(--([\w-]+)\)$/.exec(value);
  return reference ? resolve(tokens[reference[1]], tokens) : value;
}

function parseColour(value: string): Rgba {
  const hex = /^#([0-9a-f]{6})$/i.exec(value);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: 1 };
  }
  const rgb = /^rgb\((.+)\)$/.exec(value);
  if (!rgb) throw new Error(`Unsupported colour: ${value}`);
  const [r, g, b, a = "1"] = rgb[1].split(/[\s,/]+/).filter(Boolean);
  return { r: Number(r), g: Number(g), b: Number(b), a: Number(a) };
}

/** The colour as the eye sees it on an opaque background: translucent colours are blended over it. */
function blendOver(fg: Rgba, bg: Rgba): Rgba {
  const mix = (f: number, b: number) => f * fg.a + b * (1 - fg.a);
  return { r: mix(fg.r, bg.r), g: mix(fg.g, bg.g), b: mix(fg.b, bg.b), a: 1 };
}

function luminance({ r, g, b }: Rgba): number {
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrastRatio(a: Rgba, b: Rgba): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** The ratio for a text token on its background token, in one mode. */
function ratioFor(mode: Mode, pair: TextPair): number {
  const tokens = TOKENS[mode];
  const background = parseColour(resolve(tokens[pair.background], tokens));
  const text = blendOver(parseColour(resolve(tokens[pair.text], tokens)), background);
  return contrastRatio(text, background);
}

const AA_TEXT = 4.5;

describe.each<Mode>(["light", "dark"])("text contrast in %s mode", (mode) => {
  it.each(TEXT_PAIRS)("$name meets 4.5:1", (pair) => {
    if (KNOWN_SHORTFALLS[mode].has(pair.name)) return;
    expect(ratioFor(mode, pair)).toBeGreaterThanOrEqual(AA_TEXT);
  });
});

describe.each<Mode>(["light", "dark"])("known shortfalls in %s mode", (mode) => {
  it.each([...KNOWN_SHORTFALLS[mode]])("%s is still below 4.5:1, so the list does not hide a fixed pair", (name) => {
    const pair = TEXT_PAIRS.find((p) => p.name === name);
    expect(pair, name).toBeDefined();
    expect(ratioFor(mode, pair!), name).toBeLessThan(AA_TEXT);
  });
});
