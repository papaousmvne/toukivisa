import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LEVEL_LABELS } from "../content/labels";

const css = readFileSync(new URL("./global.css", import.meta.url), "utf8");
const [lightCss = "", darkCss = ""] = css.split(
  "@media (prefers-color-scheme: dark)",
);

function readColors(source: string): Map<string, string> {
  const matches = source.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/gi);
  return new Map([...matches].map(([, name = "", hex = ""]) => [name, hex]));
}

const light = readColors(lightCss);
const dark = new Map([...light, ...readColors(darkCss)]);

/** Relative luminance, as defined by WCAG 2.2. */
function luminance(hex: string): number {
  const channel = (start: number) => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function contrast(
  colors: Map<string, string>,
  front: string,
  back: string,
): number {
  const lightness = (name: string) => {
    const hex = colors.get(name);
    if (!hex) throw new Error(`Unknown color: ${name}`);
    return luminance(hex) + 0.05;
  };
  const first = lightness(front);
  const second = lightness(back);
  return Math.max(first, second) / Math.min(first, second);
}

const LEVELS = Object.keys(LEVEL_LABELS).map((level) =>
  level.replaceAll("_", "-"),
);

const TEXT_PAIRS = [
  ["ink", "background"],
  ["ink", "surface"],
  ["ink", "sea"],
  ["ink-muted", "background"],
  ["ink-muted", "surface"],
  ...LEVELS.map((level) => [level, "background"]),
  ...LEVELS.map((level) => ["on-level", level]),
  ...LEVELS.map((level) => ["on-banner", `banner-${level}`]),
] as [string, string][];

const CONTROL_PAIRS: [string, string][] = [
  ["control", "background"],
  ["control", "surface"],
  ["focus", "background"],
  ["focus", "surface"],
];

describe.each([
  { theme: "light", colors: light },
  { theme: "dark", colors: dark },
])("$theme theme", ({ colors }) => {
  it.each(TEXT_PAIRS)("text: %s on %s", (front, back) => {
    expect(contrast(colors, front, back)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(CONTROL_PAIRS)("control: %s on %s", (front, back) => {
    expect(contrast(colors, front, back)).toBeGreaterThanOrEqual(3);
  });
});
