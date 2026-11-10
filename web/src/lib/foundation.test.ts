import { describe, expect, it } from "vitest";
import { AI_DEFAULTS, MONTHLY_BUDGET_USD_MICROS } from "./ai-config";
import { isActive, primaryNav, secondaryNav } from "./navigation";
import { getTemplate, workspaceTemplates } from "./workspace-templates";

describe("workspace templates", () => {
  it("keys are unique", () => {
    const keys = workspaceTemplates.map((t) => t.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
  it("only University and Blank are in MVP scope", () => {
    expect(workspaceTemplates.filter((t) => t.status === "mvp").map((t) => t.key).sort()).toEqual(["blank", "university"]);
  });
  it("every template has the core modules and bilingual copy", () => {
    for (const t of workspaceTemplates) {
      for (const m of ["tasks", "notes", "documents", "assistant"] as const) expect(t.modules, t.key).toContain(m);
      expect(t.name.en && t.name.sw && t.description.en && t.description.sw, t.key).toBeTruthy();
    }
  });
  it("university template includes the study modules", () => {
    expect(getTemplate("university").modules).toEqual(expect.arrayContaining(["courses", "assessments", "flashcards", "quizzes", "planner"]));
  });
});

describe("navigation", () => {
  it("hrefs are unique internal paths", () => {
    const hrefs = [...primaryNav, ...secondaryNav].map((n) => n.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    for (const h of hrefs) expect(h.startsWith("/")).toBe(true);
  });
  it("isActive matches sections without false prefixes", () => {
    expect(isActive("/", "/")).toBe(true);
    expect(isActive("/workspaces", "/")).toBe(false);
    expect(isActive("/workspaces/abc", "/workspaces")).toBe(true);
    expect(isActive("/workspaces-old", "/workspaces")).toBe(false);
  });
});

describe("approved AI defaults", () => {
  it("default model is Claude Sonnet 5.5 with a USD 20 hard cap", () => {
    expect(AI_DEFAULTS.defaultModelId).toBe("claude-sonnet-5-5");
    expect(MONTHLY_BUDGET_USD_MICROS).toBe(20_000_000);
  });
});
