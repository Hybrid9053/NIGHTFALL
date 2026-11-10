import type { Dictionary } from "@/i18n";

export type NavKey = keyof Pick<Dictionary["nav"], "dashboard" | "workspaces" | "assistant" | "library" | "settings">;

export interface NavItem {
  key: NavKey;
  href: string;
  icon: "home" | "layers" | "sparkles" | "library" | "settings";
  /** Milestone that makes this section functional; undefined = available now. */
  availableIn?: string;
}

export const primaryNav: readonly NavItem[] = [
  { key: "dashboard", href: "/", icon: "home" },
  { key: "workspaces", href: "/workspaces", icon: "layers", availableIn: "M2" },
  { key: "assistant", href: "/assistant", icon: "sparkles", availableIn: "M3" },
  { key: "library", href: "/library", icon: "library", availableIn: "M5" },
];

export const secondaryNav: readonly NavItem[] = [{ key: "settings", href: "/settings", icon: "settings" }];

export const roadmap = [
  { key: "m0", status: "done" },
  { key: "m1", status: "current" },
  { key: "m2", status: "next" },
  { key: "m3", status: "planned" },
  { key: "m4", status: "planned" },
  { key: "m5", status: "planned" },
  { key: "m6", status: "planned" },
  { key: "m7", status: "planned" },
  { key: "m8", status: "planned" },
] as const satisfies ReadonlyArray<{ key: keyof Dictionary["roadmap"]; status: "done" | "current" | "next" | "planned" }>;

/** True when `pathname` is inside the section `href`. */
export function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
