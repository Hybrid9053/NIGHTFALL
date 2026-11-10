/**
 * Quick add: understand simple date words in what people type, in English and Kiswahili.
 *   "Pay rent tomorrow"            → title "Pay rent", due tomorrow
 *   "Lipa ada kesho"               → title "Lipa ada", due tomorrow
 *   "Call supplier on Friday 9am"  → due next Friday, 09:00
 *   "Mkutano Jumatatu saa 14:00"   → due next Monday, 14:00
 * Deterministic and offline (no AI). The UI always shows what was understood and lets
 * the user undo it before saving ("Don't use this date"). Pure — unit tested.
 */
import { addDays, weekday, type IsoDate } from "./dates";

export interface QuickAddResult {
  title: string;
  /** "Remind me to …" / "Nikumbushe …" → a reminder (only a suggestion; the user can change it). */
  suggestedType: "reminder" | null;
  dueDate: IsoDate | null;
  dueTime: string | null;
  /** The exact text that was interpreted (for display / undo). */
  matched: string | null;
}

const WEEKDAYS: Record<string, number> = {
  sunday: 0, sun: 0, monday: 1, mon: 1, tuesday: 2, tue: 2, tues: 2, wednesday: 3, wed: 3,
  thursday: 4, thu: 4, thur: 4, thurs: 4, friday: 5, fri: 5, saturday: 6, sat: 6,
  // Kiswahili
  jumapili: 0, jumatatu: 1, jumanne: 2, jumatano: 3, alhamisi: 4, ijumaa: 5, jumamosi: 6,
};

// (?!['’]s) — a possessive like "tomorrow's lesson" describes the thing, it is not a due date
const NOT_POSSESSIVE = "(?!['’]s\\b)";
const RELATIVE: Array<[RegExp, number]> = [
  [new RegExp(`\\b(?:the\\s+)?day after tomorrow\\b${NOT_POSSESSIVE}`, "i"), 2],
  [/\bkesho\s+kutwa\b/i, 2],
  [new RegExp(`\\btoday\\b${NOT_POSSESSIVE}|\\btonight\\b${NOT_POSSESSIVE}|\\bleo\\b`, "i"), 0],
  [new RegExp(`\\btomorrow\\b${NOT_POSSESSIVE}|\\btmrw\\b|\\bkesho\\b`, "i"), 1],
  [new RegExp(`\\bnext week\\b${NOT_POSSESSIVE}|\\bwiki ijayo\\b`, "i"), 7],
];

const WEEKDAY_RE = new RegExp(
  `\\b(next\\s+)?(${Object.keys(WEEKDAYS).sort((a, b) => b.length - a.length).join("|")})\\b(\\s+ijayo)?`,
  "i",
);

// "at 5pm", "5:30 pm", "at 17:00", "saa 14:00", "17:00"
const TIME_RE = /\b(?:at\s+|saa\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b|\b(?:at\s+|saa\s+)?([01]?\d|2[0-3]):([0-5]\d)\b/i;

// leftover connector words at the end of the title after removing the date phrase
const TRAILING = /\s+(?:on|by|at|due|for|siku\s+ya|ifikapo|tarehe|mnamo)\s*$/i;

function clean(s: string): string {
  return s.replace(/\s{2,}/g, " ").replace(TRAILING, "").replace(/[\s,;:–-]+$/, "").trim();
}

const REMIND_PREFIX = /^\s*(?:remind me (?:to |about )?|nikumbushe (?:ku)?)/i;

export function parseQuickAdd(input: string, today: IsoDate): QuickAddResult {
  const original = input.trim();
  let text = original;
  let suggestedType: QuickAddResult["suggestedType"] = null;
  const rm = text.match(REMIND_PREFIX);
  if (rm && text.length > rm[0].length) {
    suggestedType = "reminder";
    text = text.slice(rm[0].length);
  }
  let dueDate: IsoDate | null = null;
  let dueTime: string | null = null;
  const matchedParts: string[] = [];

  for (const [re, days] of RELATIVE) {
    const m = text.match(re);
    if (m) {
      dueDate = addDays(today, days);
      matchedParts.push(m[0]);
      text = text.replace(m[0], " ");
      break;
    }
  }

  if (!dueDate) {
    const m = text.match(WEEKDAY_RE);
    if (m) {
      const target = WEEKDAYS[m[2].toLowerCase()];
      // "Friday" → the next Friday, today included; "next Friday" / "Ijumaa ijayo" → at least 1 day ahead
      let delta = (target - weekday(today) + 7) % 7;
      if ((m[1] || m[3]) && delta === 0) delta = 7;
      dueDate = addDays(today, delta);
      matchedParts.push(m[0]);
      text = text.replace(m[0], " ");
    }
  }

  const tm = text.match(TIME_RE);
  if (tm) {
    let h: number;
    let min: number;
    if (tm[3]) {
      h = Number(tm[1]) % 12 + (tm[3].toLowerCase() === "pm" ? 12 : 0);
      min = Number(tm[2] ?? 0);
    } else {
      h = Number(tm[4]);
      min = Number(tm[5]);
    }
    if (h <= 23 && min <= 59) {
      dueTime = `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
      dueDate ??= today; // a time without a day means today
      matchedParts.push(tm[0]);
      text = text.replace(tm[0], " ");
    }
  }

  let title = clean(text);
  if (suggestedType && title) title = title.charAt(0).toUpperCase() + title.slice(1);
  // Never produce an empty title: if everything was a date phrase, keep the original text.
  if (!title) return { title: original, suggestedType: null, dueDate: null, dueTime: null, matched: null };
  return { title, suggestedType, dueDate, dueTime, matched: matchedParts.length ? matchedParts.join(" ").trim() : null };
}
