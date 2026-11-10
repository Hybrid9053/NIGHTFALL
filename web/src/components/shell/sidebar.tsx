"use client";

import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Icon } from "@/components/ui/icon";
import type { Dictionary } from "@/i18n";
import { format } from "@/i18n";
import { primaryNav, secondaryNav } from "@/lib/navigation";
import { NavLinks } from "./nav-links";
import { WorkspaceSwitcher } from "./workspace-switcher";

/** Sidebar contents — rendered in the desktop rail and inside the mobile drawer. */
export function SidebarContent({ t, onNavigate }: { t: Dictionary; onNavigate?: () => void }) {
  const labels = t.nav as unknown as Record<string, string>;
  const soon = (m: string) => format(t.status.comingIn, { milestone: m });
  return (
    <div className="flex h-full flex-col gap-8 px-4 py-6">
      <Link href="/" onClick={onNavigate} className="px-2" aria-label={t.app.name}>
        <Logo />
      </Link>

      <WorkspaceSwitcher t={t} />

      <nav aria-label={t.nav.primary} className="flex-1">
        <NavLinks items={primaryNav} labels={labels} soonLabel={soon} onNavigate={onNavigate} />
      </nav>

      <div className="space-y-4 border-t border-hairline pt-4">
        <NavLinks items={secondaryNav} labels={labels} soonLabel={soon} onNavigate={onNavigate} />
        <Link
          href="/design"
          onClick={onNavigate}
          className="flex items-center gap-3 px-3 text-xs text-text-soft hover:text-platinum"
        >
          <Icon name="palette" size={14} />
          {t.nav.designSystem}
        </Link>
        <div className="flex items-center gap-3 rounded-[var(--radius-sm)] border border-hairline px-3 py-2.5">
          <span className="grid size-8 place-items-center rounded-full bg-surface-raised text-text-soft">
            <Icon name="user" size={16} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm text-platinum">{t.status.notSignedIn}</p>
            <p className="text-[11px] text-text-soft">{format(t.status.comingIn, { milestone: "M1" })}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
