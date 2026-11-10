import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { colors, requiredBodyContrast } from "./tokens";

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) =>
    c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("design tokens", () => {
  it("globals.css defines exactly the same colour values as tokens.ts", () => {
    const css = readFileSync(join(__dirname, "..", "app", "globals.css"), "utf8");
    for (const [name, hex] of Object.entries(colors)) {
      expect(css, `--color-${name}`).toMatch(new RegExp(`--color-${name}:\\s*${hex};`, "i"));
    }
  });

  it.each(requiredBodyContrast)("%s on %s meets WCAG AA (4.5:1)", (fg, bg) => {
    expect(contrast(colors[fg], colors[bg])).toBeGreaterThanOrEqual(4.5);
  });

  it("text-muted is documented as failing AA for body text (guard against silent misuse)", () => {
    expect(contrast(colors["text-muted"], colors.bg)).toBeLessThan(4.5);
    expect(requiredBodyContrast.some(([fg]) => fg === "text-muted")).toBe(false);
  });

  it("background is pure black", () => {
    expect(colors.bg).toBe("#000000");
  });
});
