import type { IconName } from "@/components/ui/icon";
import type { Dictionary } from "@/i18n";

export type NavKey = keyof Pick<Dictionary["nav"], "myDay" | "schedule" | "activities" | "workspaces" | "settings">;

export interface NavItem {
  key: NavKey;
  href: string;
  icon: IconName;
  /** Extra path prefixes that belong to this section (e.g. /w/… belongs to Workspaces). */
  alsoMatches?: readonly string[];
}

/** Only places that work are shown (docs/UX_PRINCIPLES.md §3). */
export const primaryNav: readonly NavItem[] = [
  { key: "myDay", href: "/", icon: "sun" },
  { key: "schedule", href: "/schedule", icon: "calendar" },
  { key: "activities", href: "/activities", icon: "check" },
  { key: "workspaces", href: "/workspaces", icon: "layers", alsoMatches: ["/w"] },
];

export const secondaryNav: readonly NavItem[] = [{ key: "settings", href: "/settings", icon: "settings" }];

function within(pathname: string, base: string) {
  return pathname === base || pathname.startsWith(`${base}/`);
}

/** True when `pathname` is inside the section. */
export function isActive(pathname: string, href: string, alsoMatches: readonly string[] = []): boolean {
  if (href === "/") return pathname === "/";
  return within(pathname, href) || alsoMatches.some((p) => within(pathname, p));
}
