import type { Dictionary } from "@/i18n";

/**
 * Workspace starting points (D-017, D-019). The user picks the closest one, then reviews
 * and edits the proposed name and lists before anything is created. Pure configuration.
 * Healthcare is intentionally absent until a privacy/legal review (PRD §6).
 * Must match the `starter` / `icon` / `color` check constraints in the M2 migration.
 */
export const STARTER_KEYS = ["personal", "school", "university", "teaching", "business", "blank"] as const;
export type StarterKey = (typeof STARTER_KEYS)[number];

export const WORKSPACE_ICONS = ["home", "pencil", "graduation", "book", "store", "square", "briefcase", "heart", "star", "leaf", "user"] as const;
export type WorkspaceIcon = (typeof WORKSPACE_ICONS)[number];

/** Muted accent colours (no neon). Used for small dots/borders only, never body text. */
export const WORKSPACE_COLORS = {
  silver: "#c0c0c0",
  sand: "#d8c3a5",
  sage: "#9fc5a8",
  sky: "#9fb8d6",
  rose: "#d6a3a8",
  lilac: "#b7a9d6",
} as const;
export type WorkspaceColor = keyof typeof WORKSPACE_COLORS;

export interface Starter {
  key: StarterKey;
  icon: WorkspaceIcon;
  color: WorkspaceColor;
}

export const STARTERS: readonly Starter[] = [
  { key: "personal", icon: "home", color: "silver" },
  { key: "school", icon: "pencil", color: "sky" },
  { key: "university", icon: "graduation", color: "lilac" },
  { key: "teaching", icon: "book", color: "sage" },
  { key: "business", icon: "store", color: "sand" },
  { key: "blank", icon: "square", color: "silver" },
];

/** The default first workspace suggested to new users. */
export const RECOMMENDED_STARTER: StarterKey = "personal";

export function getStarter(key: string): Starter | undefined {
  return STARTERS.find((s) => s.key === key);
}

/** Proposed list names in the user's language (stored as plain text once created). */
export function starterLists(t: Dictionary, key: StarterKey): string[] {
  return t.starterLists[key].split("|").map((s) => s.trim()).filter(Boolean);
}
