/**
 * Calendar-date helpers. Dates are plain "YYYY-MM-DD" strings in the USER'S timezone
 * (profiles.timezone), so "today" means today where the user lives, not on the server.
 * Pure functions — unit tested.
 */
import type { Dictionary } from "@/i18n";
import { format } from "@/i18n";

export type IsoDate = string; // YYYY-MM-DD

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isIsoDate(s: string): boolean {
  if (!ISO_DATE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function isIsoTime(s: string): boolean {
  return ISO_TIME.test(s);
}

/** Today's date (and current hour) in an IANA timezone. */
export function nowInZone(timeZone: string, now: Date = new Date()): { date: IsoDate; hour: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, hour: Number(get("hour")) };
}

export function addDays(date: IsoDate, days: number): IsoDate {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Whole days from a to b (b - a). */
export function diffDays(a: IsoDate, b: IsoDate): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/** 0 = Sunday … 6 = Saturday */
export function weekday(date: IsoDate): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

function intlLocale(locale: string) {
  return locale === "sw" ? "sw-TZ" : "en-GB";
}

/** "Fri 14 Nov" / "Ijumaa 14 Nov" (year only when it's not this year). */
export function shortDate(date: IsoDate, locale: string, today: IsoDate): string {
  const sameYear = date.slice(0, 4) === today.slice(0, 4);
  return new Intl.DateTimeFormat(intlLocale(locale), {
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

/** "Monday, 10 November" for the My Day header. */
export function longDate(date: IsoDate, locale: string): string {
  return new Intl.DateTimeFormat(intlLocale(locale), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );
}

export type DueTone = "overdue" | "today" | "soon" | "later" | "none";

/** Human due label: "Today, 14:00", "Tomorrow", "3 days late", "Fri 14 Nov". */
export function dueLabel(
  t: Pick<Dictionary, "due">,
  locale: string,
  today: IsoDate,
  dueDate: IsoDate | null,
  dueTime: string | null,
): { text: string; tone: DueTone } | null {
  if (!dueDate) return null;
  const delta = diffDays(today, dueDate);
  let text: string;
  let tone: DueTone;
  if (delta < 0) {
    text = delta === -1 ? t.due.overdueOne : format(t.due.overdueMany, { n: String(-delta) });
    tone = "overdue";
  } else if (delta === 0) {
    text = t.due.today;
    tone = "today";
  } else if (delta === 1) {
    text = t.due.tomorrow;
    tone = "soon";
  } else {
    text = shortDate(dueDate, locale, today);
    tone = delta <= 7 ? "soon" : "later";
  }
  if (dueTime && delta >= 0) text = format(t.due.withTime, { date: text, time: dueTime.slice(0, 5) });
  return { text, tone };
}

/** Bucket used by My Day and the Tasks page. */
export type Bucket = "overdue" | "today" | "upcoming" | "later" | "noDate";
export function bucketOf(today: IsoDate, dueDate: IsoDate | null): Bucket {
  if (!dueDate) return "noDate";
  const d = diffDays(today, dueDate);
  if (d < 0) return "overdue";
  if (d === 0) return "today";
  if (d <= 7) return "upcoming";
  return "later";
}

/** Convert a local "YYYY-MM-DDTHH:MM" in `timeZone` to a UTC ISO timestamp. */
export function zonedLocalToUtc(local: string, timeZone: string): string | null {
  const m = local.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/);
  if (!m || !isIsoDate(m[1]) || !isIsoTime(`${m[2]}:${m[3]}`)) return null;
  const asUtc = Date.parse(`${m[1]}T${m[2]}:${m[3]}:00Z`);
  // offset of the zone at that instant (two passes handle DST edges)
  let guess = asUtc;
  for (let i = 0; i < 2; i++) guess = asUtc - zoneOffsetMs(guess, timeZone);
  return new Date(guess).toISOString();
}

/** UTC timestamp → local "YYYY-MM-DDTHH:MM" in `timeZone` (for datetime-local inputs). */
export function utcToZonedLocal(iso: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const g = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return `${g("year")}-${g("month")}-${g("day")}T${g("hour")}:${g("minute")}`;
}

function zoneOffsetMs(utcMs: number, timeZone: string): number {
  const local = utcToZonedLocal(new Date(utcMs).toISOString(), timeZone);
  return Date.parse(`${local}:00Z`) - Math.floor(utcMs / 60_000) * 60_000;
}

/* ===================================================================== M3 == */

/** Monday of the week containing `date` (weeks start on Monday). */
export function startOfWeek(date: IsoDate): IsoDate {
  const dow = weekday(date); // 0 = Sunday
  return addDays(date, dow === 0 ? -6 : 1 - dow);
}

/** The 7 dates Monday…Sunday of the week containing `date`. */
export function weekDates(date: IsoDate): IsoDate[] {
  const start = startOfWeek(date);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/**
 * Show an activity's wall-clock date/time (stored in the activity's own timezone) in the
 * viewer's timezone. All-day items (no time) keep their date unchanged.
 */
export function toViewerZone(
  date: IsoDate | null,
  time: string | null,
  activityZone: string,
  viewerZone: string,
): { date: IsoDate | null; time: string | null } {
  if (!date || !time || activityZone === viewerZone) return { date, time: time ? time.slice(0, 5) : null };
  const utc = zonedLocalToUtc(`${date}T${time.slice(0, 5)}`, activityZone);
  if (!utc) return { date, time: time.slice(0, 5) };
  const local = utcToZonedLocal(utc, viewerZone);
  return { date: local.slice(0, 10), time: local.slice(11, 16) };
}

/** "09:00–10:30" or "09:00". */
export function timeRange(start: string | null, end: string | null): string | null {
  if (!start) return null;
  return end ? `${start.slice(0, 5)}–${end.slice(0, 5)}` : start.slice(0, 5);
}

/** Short weekday + day, e.g. "Mon 10" / "Jumatatu 10". */
export function dayHeading(date: IsoDate, locale: string): { weekday: string; day: string } {
  const d = new Date(`${date}T00:00:00Z`);
  return {
    weekday: new Intl.DateTimeFormat(locale === "sw" ? "sw-TZ" : "en-GB", { weekday: "short", timeZone: "UTC" }).format(d),
    day: String(d.getUTCDate()),
  };
}
