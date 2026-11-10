/**
 * Unified activity model (M3) — shared constants and pure helpers. Unit tested.
 * Must match the enums / functions in supabase/migrations/*_m3_activities.sql.
 */
import type { IconName } from "@/components/ui/icon";
import { addDays, type IsoDate } from "./dates";

export const ACTIVITY_TYPES = ["task", "reminder", "event", "deadline", "goal"] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export const ACTIVITY_STATUSES = ["todo", "in_progress", "done", "cancelled"] as const;
export type ActivityStatus = (typeof ACTIVITY_STATUSES)[number];

export const PRIORITIES = ["low", "normal", "high", "urgent"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const REPEAT_RULES = ["none", "daily", "weekdays", "weekly", "monthly", "yearly"] as const;
export type RepeatRule = (typeof REPEAT_RULES)[number];

export const TYPE_ICON: Record<ActivityType, IconName> = {
  task: "check",
  reminder: "bell",
  event: "calendar",
  deadline: "flag",
  goal: "star",
};

export function isOpen(status: ActivityStatus): boolean {
  return status === "todo" || status === "in_progress";
}

export function isImportant(priority: Priority): boolean {
  return priority === "high" || priority === "urgent";
}

/** Sensible defaults per type for the quick-add form (short forms, minimal decisions). */
export function needsDate(type: ActivityType): boolean {
  return type === "event" || type === "deadline" || type === "reminder";
}

/* ---------------------------------------------------------------- recurrence -- */

function daysInMonth(y: number, m: number) {
  return new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
}

/** Same rules as public.next_occurrence() in Postgres (monthly/yearly clamp to month end). */
export function nextOccurrence(d: IsoDate, rule: RepeatRule): IsoDate | null {
  const [y, m, day] = d.split("-").map(Number);
  switch (rule) {
    case "daily":
      return addDays(d, 1);
    case "weekdays": {
      let n = addDays(d, 1);
      while ([0, 6].includes(new Date(`${n}T00:00:00Z`).getUTCDay())) n = addDays(n, 1);
      return n;
    }
    case "weekly":
      return addDays(d, 7);
    case "monthly": {
      const ny = m === 12 ? y + 1 : y;
      const nm = m === 12 ? 0 : m; // 0-based month index of the next month
      const nd = Math.min(day, daysInMonth(ny, nm));
      return `${ny}-${String(nm + 1).padStart(2, "0")}-${String(nd).padStart(2, "0")}`;
    }
    case "yearly": {
      const nd = Math.min(day, daysInMonth(y + 1, m - 1));
      return `${y + 1}-${String(m).padStart(2, "0")}-${String(nd).padStart(2, "0")}`;
    }
    default:
      return null;
  }
}

/**
 * Dates on which a (possibly repeating) activity happens within [from, to] (inclusive),
 * starting at its current date. Used by the schedule views. Capped for safety.
 */
export function occurrencesInRange(
  start: IsoDate,
  rule: RepeatRule,
  until: IsoDate | null,
  from: IsoDate,
  to: IsoDate,
  max = 400,
): IsoDate[] {
  const out: IsoDate[] = [];
  let d: IsoDate | null = start;
  let guard = 0;
  while (d && d <= to && (!until || d <= until) && guard < 5000 && out.length < max) {
    if (d >= from) out.push(d);
    if (rule === "none") break;
    d = nextOccurrence(d, rule);
    guard++;
  }
  return out;
}
