/**
 * Approved AI defaults (founder decisions, 2026-11-10 — docs/DECISION_LOG.md Q2/Q3).
 * Display-only in M0. In M3 the server enforces the budget BEFORE every provider call.
 * No API keys live here or anywhere in client code.
 */
export const AI_DEFAULTS = {
  provider: "anthropic",
  defaultModelId: "claude-sonnet-5-5",
  defaultModelLabel: "Claude Sonnet 5.5",
  monthlyBudgetUsd: 20,
} as const;

/** Budget in integer micro-dollars, the unit used by usage_records (no float drift). */
export const MONTHLY_BUDGET_USD_MICROS = AI_DEFAULTS.monthlyBudgetUsd * 1_000_000;
