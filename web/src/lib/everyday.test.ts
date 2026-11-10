import { describe, expect, it } from "vitest";
import { en } from "@/i18n/en";
import { sw } from "@/i18n/sw";
import { addDays, bucketOf, diffDays, dueLabel, isIsoDate, nowInZone, utcToZonedLocal, zonedLocalToUtc } from "./dates";
import { parseQuickAdd } from "./quick-add";
import { ICON_NAMES } from "@/components/ui/icon";
import { STARTERS, starterLists, WORKSPACE_COLORS, WORKSPACE_ICONS } from "./starters";

// 2026-11-10 is a Tuesday
const TODAY = "2026-11-10";

describe("quick add — everyday date words", () => {
  const cases: Array<[string, string, string | null, string | null]> = [
    ["Pay rent tomorrow", "Pay rent", "2026-11-11", null],
    ["Lipa ada kesho", "Lipa ada", "2026-11-11", null],
    ["Buy bread today", "Buy bread", TODAY, null],
    ["Nunua mkate leo", "Nunua mkate", TODAY, null],
    ["Submit report the day after tomorrow", "Submit report", "2026-11-12", null],
    ["Peleka barua kesho kutwa", "Peleka barua", "2026-11-12", null],
    ["Call supplier on Friday", "Call supplier", "2026-11-13", null],
    ["Mkutano wa wazazi Ijumaa", "Mkutano wa wazazi", "2026-11-13", null],
    ["Team meeting Tuesday", "Team meeting", TODAY, null], // same weekday → today
    ["Team meeting next Tuesday", "Team meeting", "2026-11-17", null],
    ["Mkutano Jumanne ijayo", "Mkutano", "2026-11-17", null],
    ["Plan lessons next week", "Plan lessons", "2026-11-17", null],
    ["Panga masomo wiki ijayo", "Panga masomo", "2026-11-17", null],
    ["Call mum tomorrow at 5pm", "Call mum", "2026-11-11", "17:00"],
    ["Dentist Friday 9:30am", "Dentist", "2026-11-13", "09:30"],
    ["Mkutano Jumatatu saa 14:00", "Mkutano", "2026-11-16", "14:00"],
    ["Standup at 17:45", "Standup", TODAY, "17:45"],
    ["Read chapter 4", "Read chapter 4", null, null],
    ["Buy 2 kg sugar", "Buy 2 kg sugar", null, null],
  ];
  it.each(cases)("%s", (input, title, date, time) => {
    const r = parseQuickAdd(input, TODAY);
    expect(r.title).toBe(title);
    expect(r.dueDate).toBe(date);
    expect(r.dueTime).toBe(time);
  });

  it("never returns an empty title (a bare date word stays as text)", () => {
    expect(parseQuickAdd("tomorrow", TODAY)).toEqual({ title: "tomorrow", suggestedType: null, dueDate: null, dueTime: null, matched: null });
  });
  it("does not match words that merely contain a date word", () => {
    expect(parseQuickAdd("Read Leonardo biography", TODAY).dueDate).toBeNull(); // "Leo…" is not "leo"
    expect(parseQuickAdd("Buy kesholder parts", TODAY).dueDate).toBeNull(); // "kesho…" inside a word
  });
  it("reports what it understood so the user can undo it", () => {
    expect(parseQuickAdd("Pay rent tomorrow at 9am", TODAY).matched).toBe("tomorrow at 9am");
  });
});

describe("dates in the user's timezone", () => {
  it("today depends on the user's timezone, not the server's", () => {
    const instant = new Date("2026-11-10T22:30:00Z");
    expect(nowInZone("Africa/Dar_es_Salaam", instant).date).toBe("2026-11-11"); // UTC+3
    expect(nowInZone("America/New_York", instant).date).toBe("2026-11-10");
    expect(nowInZone("Africa/Dar_es_Salaam", instant).hour).toBe(1);
  });
  it("date arithmetic", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(diffDays("2026-11-10", "2026-11-03")).toBe(-7);
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("2026-02-28")).toBe(true);
  });
  it("buckets", () => {
    expect(bucketOf(TODAY, "2026-11-09")).toBe("overdue");
    expect(bucketOf(TODAY, TODAY)).toBe("today");
    expect(bucketOf(TODAY, "2026-11-17")).toBe("upcoming");
    expect(bucketOf(TODAY, "2026-11-18")).toBe("later");
    expect(bucketOf(TODAY, null)).toBe("noDate");
  });
  it("human due labels in English and Kiswahili", () => {
    expect(dueLabel(en, "en", TODAY, TODAY, "14:00:00")).toEqual({ text: "Today, 14:00", tone: "today" });
    expect(dueLabel(en, "en", TODAY, "2026-11-11", null)).toEqual({ text: "Tomorrow", tone: "soon" });
    expect(dueLabel(en, "en", TODAY, "2026-11-07", null)).toEqual({ text: "3 days late", tone: "overdue" });
    expect(dueLabel(sw, "sw", TODAY, "2026-11-11", null)?.text).toBe("Kesho");
    expect(dueLabel(sw, "sw", TODAY, "2026-11-09", null)?.text).toBe("Imechelewa siku 1");
    expect(dueLabel(en, "en", TODAY, "2026-11-14", null)?.text).toMatch(/Sat.*14.*Nov/);
    expect(dueLabel(en, "en", TODAY, null, null)).toBeNull();
  });
  it("reminder times round-trip between local time and UTC", () => {
    const utc = zonedLocalToUtc("2026-11-11T09:00", "Africa/Dar_es_Salaam");
    expect(utc).toBe("2026-11-11T06:00:00.000Z");
    expect(utcToZonedLocal(utc!, "Africa/Dar_es_Salaam")).toBe("2026-11-11T09:00");
    expect(zonedLocalToUtc("2026-07-01T09:00", "Europe/London")).toBe("2026-07-01T08:00:00.000Z"); // BST
    expect(zonedLocalToUtc("not a date", "UTC")).toBeNull();
  });
});

describe("workspace starters", () => {
  it("every workspace icon allowed by the database exists in the icon set (no empty icon boxes)", () => {
    for (const icon of WORKSPACE_ICONS) expect(ICON_NAMES, icon).toContain(icon);
  });
  it("proposed names are everyday words (the shop is 'My shop', not the option label)", () => {
    expect(en.starters.business.defaultName).toBe("My shop");
    expect(sw.starters.business.defaultName).toBe("Duka langu");
  });
  it("only everyday, non-regulated starting points (no healthcare yet)", () => {
    expect(STARTERS.map((s) => s.key)).toEqual(["personal", "school", "university", "teaching", "business", "blank"]);
  });
  it("every starter has bilingual copy and 1–12 proposed lists of valid length", () => {
    for (const s of STARTERS) {
      for (const t of [en, sw]) {
        expect(t.starters[s.key].name.length).toBeGreaterThan(0);
        const lists = starterLists(t, s.key);
        expect(lists.length).toBeGreaterThanOrEqual(1);
        expect(lists.length).toBeLessThanOrEqual(12);
        for (const l of lists) expect(l.length).toBeLessThanOrEqual(40);
      }
      expect(WORKSPACE_ICONS).toContain(s.icon);
      expect(Object.keys(WORKSPACE_COLORS)).toContain(s.color);
    }
  });
});
