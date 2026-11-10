/** Up to two uppercase initials from a name or email (for the avatar placeholder). */
export function initials(nameOrEmail: string): string {
  const base = nameOrEmail.includes("@") ? nameOrEmail.split("@")[0].replace(/[._-]+/g, " ") : nameOrEmail;
  const parts = base.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length >= 2 ? [parts[0], parts[parts.length - 1]] : parts.slice(0, 1);
  const out = letters.map((p) => Array.from(p)[0] ?? "").join("").toUpperCase();
  return out || "?";
}

/** Localised long date, e.g. "10 November 2026" / "10 Novemba 2026". */
export function formatDate(iso: string, locale: string, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat(locale === "sw" ? "sw-TZ" : "en-GB", { dateStyle: "long", timeZone }).format(new Date(iso));
  } catch {
    return new Date(iso).toISOString().slice(0, 10);
  }
}
