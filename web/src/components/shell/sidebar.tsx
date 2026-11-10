"use client";

import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { Icon } from "@/components/ui/icon";
import type { Dictionary, Locale } from "@/i18n";
import { format } from "@/i18n";
import { primaryNav, secondaryNav } from "@/lib/navigation";
import { signOutAction } from "@/server/actions/auth";
import { NavLinks } from "./nav-links";
import { WorkspaceSwitcher } from "./workspace-switcher";

export interface ShellUser {
  name: string;
  email: string;
  initials: string;
}

/** Sidebar contents — rendered in the desktop rail and inside the mobile drawer. */
export function SidebarContent({
  t,
  locale,
  user,
  onNavigate,
}: {
  t: Dictionary;
  locale: Locale;
  user: ShellUser;
  onNavigate?: () => void;
}) {
  const labels = t.nav as unknown as Record<string, string>;
  const soon = (m: string) => format(t.status.comingIn, { milestone: m });
  return (
    <div className="flex h-full flex-col gap-8 overflow-y-auto px-4 py-6">
      <Link href="/" onClick={onNavigate} className="px-2" aria-label={t.app.name}>
        <Logo />
      </Link>

      <WorkspaceSwitcher t={t} />

      <nav aria-label={t.nav.primary} className="flex-1">
        <NavLinks items={primaryNav} labels={labels} soonLabel={soon} onNavigate={onNavigate} />
      </nav>

      <div className="space-y-4 border-t border-hairline pt-4">
        <NavLinks items={secondaryNav} labels={labels} soonLabel={soon} onNavigate={onNavigate} />
        <Link href="/design" onClick={onNavigate} className="flex items-center gap-3 px-3 text-xs text-text-soft hover:text-platinum">
          <Icon name="palette" size={14} />
          {t.nav.designSystem}
        </Link>

        <LanguageSwitcher current={locale} label={t.language.change} className="px-2" />

        <div className="rounded-[var(--radius-sm)] border border-hairline p-2">
          <Link
            href="/settings"
            onClick={onNavigate}
            className="flex items-center gap-3 rounded-[10px] px-1 py-1 hover:bg-surface"
          >
            <span
              aria-hidden="true"
              className="grid size-9 shrink-0 place-items-center rounded-full border border-hairline-strong bg-surface-raised text-xs font-semibold tracking-wider text-silver"
            >
              {user.initials}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm text-platinum">{user.name}</span>
              <span className="block truncate text-[11px] text-text-soft">{user.email}</span>
            </span>
          </Link>
          <form action={signOutAction} className="mt-2">
            <button
              type="submit"
              className="flex h-9 w-full items-center gap-3 rounded-[10px] px-2 text-sm text-text-soft hover:bg-surface hover:text-platinum"
            >
              <Icon name="logout" size={16} />
              {t.auth.signOut}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
