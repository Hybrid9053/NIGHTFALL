import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { en } from "@/i18n/en";
import { AI_DEFAULTS, MONTHLY_BUDGET_USD_MICROS } from "./ai-config";
import { isActive, primaryNav, secondaryNav } from "./navigation";

describe("navigation", () => {
  it("is short and plain: My Day, Schedule, Activities, Workspaces + Settings", () => {
    expect(primaryNav.map((n) => en.nav[n.key])).toEqual(["My Day", "Schedule", "Activities", "Workspaces"]);
    expect(secondaryNav.map((n) => en.nav[n.key])).toEqual(["Settings"]);
  });
  it("hrefs are unique internal paths", () => {
    const hrefs = [...primaryNav, ...secondaryNav].map((n) => n.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    for (const h of hrefs) expect(h.startsWith("/")).toBe(true);
  });
  it("isActive matches sections without false prefixes", () => {
    expect(isActive("/", "/")).toBe(true);
    expect(isActive("/activities", "/")).toBe(false);
    expect(isActive("/activities/abc", "/activities")).toBe(true);
    expect(isActive("/activitiesx", "/activities")).toBe(false);
    expect(isActive("/w/123", "/workspaces", ["/w"])).toBe(true);
    expect(isActive("/wx", "/workspaces", ["/w"])).toBe(false);
  });
});

describe("plain language (docs/UX_PRINCIPLES.md §2)", () => {
  const strings = (o: object): string[] => Object.values(o).flatMap((v) => (typeof v === "string" ? [v] : strings(v)));
  it("no milestone codes or developer jargon in user-facing English strings", () => {
    for (const s of strings(en)) {
      expect(s, s).not.toMatch(/\bM\d\b/); // e.g. "Coming in M3"
      expect(s, s).not.toMatch(/\b(entity|repository|schema|configure|workflow|RLS|UUID|endpoint)\b/i);
    }
  });
  it("components do not hard-code milestone codes", () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const f of readdirSync(dir)) {
        const p = join(dir, f);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.tsx$/.test(f) && !p.includes("/design/")) files.push(p);
      }
    };
    walk(join(__dirname, "..", "components"));
    walk(join(__dirname, "..", "app"));
    for (const f of files) expect(readFileSync(f, "utf8"), f).not.toMatch(/["'>]\s*M\d\s*["'<]|availableIn/);
  });
});

describe("approved AI defaults", () => {
  it("default model is Claude Sonnet 5.5 with a USD 20 hard cap", () => {
    expect(AI_DEFAULTS.defaultModelId).toBe("claude-sonnet-5-5");
    expect(MONTHLY_BUDGET_USD_MICROS).toBe(20_000_000);
  });
});
