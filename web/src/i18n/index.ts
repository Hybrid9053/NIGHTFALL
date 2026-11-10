import { en, type Dictionary } from "./en";
import { sw } from "./sw";

export const locales = ["en", "sw"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";

export const localeNames: Record<Locale, string> = { en: "English", sw: "Kiswahili" };

const dictionaries: Record<Locale, Dictionary> = { en, sw };

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (locales as readonly string[]).includes(value);
}

/**
 * Returns the dictionary for a locale. The request's locale is resolved in
 * src/server/auth.ts (profile when signed in, cookie when signed out).
 */
export function getDictionary(locale: Locale = defaultLocale): Dictionary {
  return dictionaries[locale];
}

/** Replace `{name}` placeholders. Unknown placeholders are left visible on purpose. */
export function format(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match);
}

export type { Dictionary };
