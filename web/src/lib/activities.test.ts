import { describe, expect, it } from "vitest";
import { en } from "@/i18n/en";
import { sw } from "@/i18n/sw";
import { ACTIVITY_STATUSES, ACTIVITY_TYPES, isOpen, nextOccurrence, occurrencesInRange, PRIORITIES, REPEAT_RULES, TYPE_ICON } from "./activities";
import { startOfWeek, timeRange, toViewerZone, weekDates } from "./dates";
import { parseQuickAdd } from "./quick-add";
import { ICON_NAMES } from "@/components/ui/icon";

describe("recurrence (must match public.next_occurrence in Postgres)", () => {
  // the same cases are asserted in supabase/tests/database/activities_rls.test.sql
  it("matches the database examples", () => {
    expect(nextOccurrence("2026-11-13", "weekdays")).toBe("2026-11-16"); // Fri → Mon
    expect(nextOccurrence("2026-01-31", "monthly")).toBe("2026-02-28"); // clamp
    expect(nextOccurrence("2026-11-10", "weekly")).toBe("2026-11-17");
  });
  it("other rules", () => {
    expect(nextOccurrence("2026-12-31", "daily")).toBe("2027-01-01");
    expect(nextOccurrence("2026-12-15", "monthly")).toBe("2027-01-15");
    expect(nextOccurrence("2028-02-29", "yearly")).toBe("2029-02-28");
    expect(nextOccurrence("2026-11-10", "none")).toBeNull();
  });
  it("occurrences inside a visible range", () => {
    expect(occurrencesInRange("2026-11-10", "weekly", null, "2026-11-01", "2026-11-30")).toEqual(["2026-11-10", "2026-11-17", "2026-11-24"]);
    expect(occurrencesInRange("2026-11-13", "weekdays", null, "2026-11-13", "2026-11-17")).toEqual(["2026-11-13", "2026-11-16", "2026-11-17"]);
    expect(occurrencesInRange("2026-11-10", "daily", "2026-11-12", "2026-11-01", "2026-11-30")).toEqual(["2026-11-10", "2026-11-11", "2026-11-12"]);
    expect(occurrencesInRange("2026-11-10", "none", null, "2026-11-01", "2026-11-30")).toEqual(["2026-11-10"]);
    expect(occurrencesInRange("2026-11-10", "none", null, "2026-12-01", "2026-12-31")).toEqual([]);
  });
});

describe("activity model", () => {
  it("statuses, priorities, types and repeat rules match the database enums", () => {
    expect(ACTIVITY_STATUSES).toEqual(["todo", "in_progress", "done", "cancelled"]);
    expect(PRIORITIES).toEqual(["low", "normal", "high", "urgent"]);
    expect(ACTIVITY_TYPES).toEqual(["task", "reminder", "event", "deadline", "goal"]);
    expect(REPEAT_RULES).toEqual(["none", "daily", "weekdays", "weekly", "monthly", "yearly"]);
  });
  it("every type has an existing icon and a label in both languages", () => {
    for (const type of ACTIVITY_TYPES) {
      expect(ICON_NAMES).toContain(TYPE_ICON[type]);
      expect(en.activity.types[type]).toBeTruthy();
      expect(sw.activity.types[type]).toBeTruthy();
    }
  });
  it("open = to do or in progress", () => {
    expect(isOpen("todo") && isOpen("in_progress")).toBe(true);
    expect(isOpen("done") || isOpen("cancelled")).toBe(false);
  });
});

describe("schedule dates", () => {
  it("weeks start on Monday", () => {
    expect(startOfWeek("2026-11-10")).toBe("2026-11-09"); // Tue → Mon
    expect(startOfWeek("2026-11-15")).toBe("2026-11-09"); // Sun → Mon
    expect(weekDates("2026-11-10")).toEqual(["2026-11-09", "2026-11-10", "2026-11-11", "2026-11-12", "2026-11-13", "2026-11-14", "2026-11-15"]);
  });
  it("shows an activity's time in the viewer's timezone", () => {
    // 09:00 in Dar es Salaam (UTC+3) is 06:00 in London (winter)
    expect(toViewerZone("2026-11-10", "09:00:00", "Africa/Dar_es_Salaam", "Europe/London")).toEqual({ date: "2026-11-10", time: "06:00" });
    // late evening in New York is the next day in Dar es Salaam
    expect(toViewerZone("2026-11-10", "22:30", "America/New_York", "Africa/Dar_es_Salaam")).toEqual({ date: "2026-11-11", time: "06:30" });
    // same zone or all-day → unchanged
    expect(toViewerZone("2026-11-10", "09:00:00", "Africa/Dar_es_Salaam", "Africa/Dar_es_Salaam")).toEqual({ date: "2026-11-10", time: "09:00" });
    expect(toViewerZone("2026-11-10", null, "America/New_York", "Africa/Dar_es_Salaam")).toEqual({ date: "2026-11-10", time: null });
  });
  it("time ranges", () => {
    expect(timeRange("09:00:00", "10:30:00")).toBe("09:00–10:30");
    expect(timeRange("09:00", null)).toBe("09:00");
    expect(timeRange(null, null)).toBeNull();
  });
});

describe("quick add — reminders in everyday words (no AI)", () => {
  it("“Remind me to … at 7 AM” becomes a reminder suggestion with time", () => {
    const r = parseQuickAdd("Remind me to prepare tomorrow's lesson at 7 AM", "2026-11-10");
    expect(r.suggestedType).toBe("reminder");
    expect(r.title).toBe("Prepare tomorrow's lesson");
    expect(r.dueTime).toBe("07:00");
    expect(r.dueDate).toBe("2026-11-10"); // "tomorrow's" is part of the title, not the date
  });
  it("possessives are not dates, but plain date words still are", () => {
    expect(parseQuickAdd("Review today's sales", "2026-11-10")).toMatchObject({ title: "Review today's sales", dueDate: null });
    expect(parseQuickAdd("Review sales today", "2026-11-10")).toMatchObject({ title: "Review sales", dueDate: "2026-11-10" });
  });
  it("Kiswahili: “Nikumbushe kulipa ada kesho saa 9:00”", () => {
    const r = parseQuickAdd("Nikumbushe kulipa ada kesho saa 9:00", "2026-11-10");
    expect(r.suggestedType).toBe("reminder");
    expect(r.title).toBe("Lipa ada");
    expect(r.dueDate).toBe("2026-11-11");
    expect(r.dueTime).toBe("09:00");
  });
  it("ordinary text is not a reminder", () => {
    expect(parseQuickAdd("Buy sugar", "2026-11-10").suggestedType).toBeNull();
  });
});

import { createActivitySchema, fieldErrors } from "./validation";
describe("activity validation (plain per-type rules)", () => {
  const base = { type: "task", workspaceId: "", listId: "", title: "Buy sugar", date: "", startTime: "", endTime: "", remindAt: "", priority: "normal", repeat: "none", repeatUntil: "" };
  const errs = (v: object) => {
    const r = createActivitySchema.safeParse({ ...base, ...v });
    return r.success ? {} : fieldErrors(r.error);
  };
  it("a task needs only a title; it can be personal (no workspace)", () => {
    const r = createActivitySchema.safeParse(base);
    expect(r.success && r.data.workspaceId).toBe(null);
  });
  it("events, deadlines and reminders need a date; reminders need a time", () => {
    expect(errs({ type: "event" })).toEqual({ date: "dateRequired" });
    expect(errs({ type: "deadline" })).toEqual({ date: "dateRequired" });
    expect(errs({ type: "reminder", date: "2026-11-10" })).toEqual({ startTime: "reminderInvalid" });
    expect(errs({ type: "reminder", date: "2026-11-10", startTime: "07:00" })).toEqual({});
  });
  it("times, ranges and repeats are validated", () => {
    expect(errs({ startTime: "09:00" })).toEqual({ startTime: "timeNeedsDate" });
    expect(errs({ date: "2026-11-10", startTime: "10:00", endTime: "09:00" })).toEqual({ endTime: "endBeforeStart" });
    expect(errs({ repeat: "daily" })).toEqual({ repeat: "repeatNeedsDate" });
    expect(errs({ date: "2026-11-10", repeat: "weekly", repeatUntil: "2026-11-01" })).toEqual({ repeatUntil: "repeatUntilInvalid" });
    expect(errs({ date: "2026-02-30" })).toEqual({ date: "dateInvalid" });
    expect(errs({ type: "meeting" })).toEqual({ type: "choiceInvalid" });
    expect(errs({ priority: "critical" })).toEqual({ priority: "choiceInvalid" });
  });
  it("a personal activity cannot use a workspace list", () => {
    expect(errs({ listId: "11111111-1111-4111-8111-111111111111" })).toEqual({ listId: "notFound" });
  });
});
