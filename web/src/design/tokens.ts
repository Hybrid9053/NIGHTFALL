/**
 * NIGHTFALL design tokens — single source of truth.
 * Mirrors the Android app's Theme.kt (black / silver / platinum, Lato).
 * `globals.css` must define the same values; `tokens.test.ts` enforces it.
 */
export const colors = {
  bg: "#000000",
  surface: "#101010",
  "surface-raised": "#181818",
  hairline: "#262626",
  "hairline-strong": "#3a3a3a",
  silver: "#c0c0c0",
  platinum: "#e5e5e5",
  white: "#ffffff",
  "text-soft": "#a6a6a6",
  /** ~4.1:1 on black — large text / decorative only (fails AA for body). */
  "text-muted": "#6e6e6e",
  danger: "#e08a84",
  success: "#9fc5a8",
} as const;

export type ColorToken = keyof typeof colors;

/** Text/background pairs that must meet WCAG 2.2 AA for normal text (4.5:1). */
export const requiredBodyContrast: Array<[ColorToken, ColorToken]> = [
  ["platinum", "bg"],
  ["platinum", "surface"],
  ["platinum", "surface-raised"],
  ["text-soft", "bg"],
  ["text-soft", "surface"],
  ["silver", "bg"],
  ["danger", "bg"],
  ["danger", "surface"],
  ["success", "surface"],
  ["bg", "silver"], // dark text on the silver primary button
];

export const radii = { sm: "14px", md: "18px", lg: "22px" } as const;
export const motion = { fast: "150ms", base: "200ms" } as const;
