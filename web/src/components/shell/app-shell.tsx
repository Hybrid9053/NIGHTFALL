"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { Icon } from "@/components/ui/icon";
import type { Dictionary, Locale } from "@/i18n";
import { ReminderBell } from "@/components/activities/reminder-bell";
import { SidebarContent, type ShellUser } from "./sidebar";
import type { SwitcherWorkspace } from "./workspace-switcher";

/**
 * Responsive application frame:
 *  - lg and up: fixed 280px sidebar rail
 *  - below lg: top bar + slide-in drawer (focus-trapped dialog, Esc to close)
 */
export function AppShell({
  t,
  locale,
  user,
  workspaces,
  children,
}: {
  t: Dictionary;
  locale: Locale;
  user: ShellUser;
  workspaces: SwitcherWorkspace[];
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const closeRef = useRef<HTMLButtonElement>(null);
  const openRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);

  // Close the drawer on navigation.
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const opener = openRef.current;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if (e.key === "Tab" && drawerRef.current) {
        const focusables = drawerRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      opener?.focus();
    };
  }, [open]);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[280px_1fr]">
      {/* Desktop rail */}
      <aside className="sticky top-0 hidden h-dvh border-r border-hairline bg-bg lg:block">
        <SidebarContent t={t} locale={locale} user={user} workspaces={workspaces} />
      </aside>

      {/* Mobile top bar */}
      <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-hairline bg-bg/85 px-4 backdrop-blur lg:hidden">
        <button
          ref={openRef}
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t.nav.openMenu}
          aria-expanded={open}
          aria-controls="nf-drawer"
          className="grid size-10 place-items-center rounded-full text-platinum hover:bg-surface"
        >
          <Icon name="menu" size={20} />
        </button>
        <Logo />
        <span className="w-10" aria-hidden="true" />
      </div>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          />
          <div
            ref={drawerRef}
            id="nf-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={t.nav.primary}
            className="absolute inset-y-0 left-0 w-[min(86vw,300px)] border-r border-hairline bg-bg shadow-2xl"
          >
            <button
              ref={closeRef}
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t.nav.closeMenu}
              className="absolute right-3 top-5 z-10 grid size-9 place-items-center rounded-full text-text-soft hover:bg-surface hover:text-platinum"
            >
              <Icon name="close" size={18} />
            </button>
            <SidebarContent t={t} locale={locale} user={user} workspaces={workspaces} onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}

      {/* one reminder bell (one poller): top-right on every screen size */}
      <div className="fixed right-2 top-1.5 z-40 lg:right-6 lg:top-5">
        <ReminderBell t={t} locale={locale} />
      </div>

      <div className="flex min-w-0 flex-col">
        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-8 lg:px-12 lg:py-14">
          {children}
        </main>
        <footer className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 pb-8 text-xs text-text-soft sm:px-8 lg:px-12">
          <span>{t.app.tagline}</span>
        </footer>
      </div>
    </div>
  );
}
