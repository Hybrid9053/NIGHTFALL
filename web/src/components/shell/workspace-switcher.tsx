"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { cx } from "@/components/ui/primitives";
import { WorkspaceIconBox } from "@/components/workspaces/workspace-badge";
import type { Dictionary } from "@/i18n";
import type { WorkspaceColor } from "@/lib/starters";

export interface SwitcherWorkspace {
  id: string;
  name: string;
  icon: string;
  color: WorkspaceColor;
}

/**
 * Shows which workspace you are in (always visible) and lets you jump to another one.
 * Outside a workspace it reads "All workspaces". The list contains only workspaces the
 * server returned for this user (RLS-filtered).
 */
export function WorkspaceSwitcher({ t, workspaces, onNavigate }: { t: Dictionary; workspaces: SwitcherWorkspace[]; onNavigate?: () => void }) {
  const pathname = usePathname() ?? "/";
  const activeId = pathname.match(/^\/w\/([0-9a-f-]{36})/)?.[1];
  const current = workspaces.find((w) => w.id === activeId);
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const go = () => {
    setOpen(false);
    onNavigate?.();
  };

  return (
    <div ref={ref} className="relative">
      <p className="mb-2 px-2 text-[11px] uppercase tracking-[0.18em] text-text-soft">{t.switcher.label}</p>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`${t.switcher.choose}: ${current?.name ?? t.switcher.all}`}
        className="flex min-h-14 w-full items-center gap-3 rounded-[var(--radius-sm)] border border-hairline bg-surface px-3 py-2 text-left hover:border-hairline-strong"
      >
        {current ? (
          <WorkspaceIconBox icon={current.icon} color={current.color} size="sm" />
        ) : (
          <span aria-hidden="true" className="grid size-8 place-items-center rounded-[10px] border border-hairline-strong text-text-soft">
            <Icon name="layers" size={15} />
          </span>
        )}
        <span className="min-w-0 flex-1 truncate text-sm text-platinum">{current?.name ?? (workspaces.length ? t.switcher.all : t.switcher.none)}</span>
        <Icon name="chevron" size={16} className={cx("text-text-soft transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div id={menuId} className="absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-[var(--radius-sm)] border border-hairline-strong bg-surface-raised shadow-2xl">
          <ul className="max-h-72 overflow-y-auto py-1">
            {workspaces.map((w) => (
              <li key={w.id}>
                <Link
                  href={`/w/${w.id}`}
                  onClick={go}
                  aria-current={w.id === activeId ? "page" : undefined}
                  className={cx("flex min-h-11 items-center gap-3 px-3 py-1.5 text-sm hover:bg-surface", w.id === activeId ? "text-white" : "text-platinum")}
                >
                  <WorkspaceIconBox icon={w.icon} color={w.color} size="sm" />
                  <span className="min-w-0 flex-1 truncate">{w.name}</span>
                  {w.id === activeId && <Icon name="check" size={14} className="text-silver" />}
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/workspaces/new" onClick={go} className="flex min-h-11 items-center gap-3 border-t border-hairline px-3 text-sm text-text-soft hover:bg-surface hover:text-white">
            <Icon name="plus" size={16} />
            {t.switcher.new}
          </Link>
        </div>
      )}
    </div>
  );
}
