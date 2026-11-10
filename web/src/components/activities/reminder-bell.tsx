"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { cx } from "@/components/ui/primitives";
import type { Dictionary } from "@/i18n";
import { format } from "@/i18n";
import { WORKSPACE_COLORS } from "@/lib/starters";
import { completeFromReminderAction, dismissReminderAction, pollRemindersAction } from "@/server/actions/activities";
import type { ReminderItem } from "@/server/activities";

const POLL_MS = 60_000;

/** "5 min", "2 hr", "3 days" — how late a reminder is (null when it is due now). */
function lateness(iso: string, locale: string): string | null {
  const minutes = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (minutes < 2) return null;
  const [n, unit] = minutes < 60 ? [minutes, "minute"] : minutes < 1440 ? [Math.round(minutes / 60), "hour"] : [Math.round(minutes / 1440), "day"];
  return new Intl.NumberFormat(locale === "sw" ? "sw" : "en", { style: "unit", unit: unit as string, unitDisplay: "short" }).format(n as number);
}

/**
 * Reminder delivery while NIGHTFALL is open (the only channel available today — see
 * docs/DECISION_LOG.md D-022). Every minute it asks the server, which claims due reminders
 * exactly once in the database; newly due ones can also show a browser pop-up if the user
 * allowed it. Missed reminders (app was closed) appear here, marked as late, on next open.
 */
export function ReminderBell({ t, locale }: { t: Pick<Dictionary, "reminders">; locale: string }) {
  const [items, setItems] = useState<ReminderItem[]>([]);
  const [open, setOpen] = useState(false);
  // Browser permission is read while rendering the open panel (closed on the server, so no mismatch).
  const [, rerender] = useState(0);
  const permission: NotificationPermission | "unsupported" = !open ? "default" : typeof Notification === "undefined" ? "unsupported" : Notification.permission;
  const panelId = useId();
  const ref = useRef<HTMLDivElement>(null);

  const poll = useCallback(async () => {
    try {
      const res = await pollRemindersAction();
      setItems(res.items);
      if (res.newIds.length && typeof Notification !== "undefined" && Notification.permission === "granted") {
        for (const r of res.items.filter((i) => res.newIds.includes(i.id))) {
          try {
            new Notification(r.title, { tag: `nf-reminder-${r.id}`, body: r.workspace?.name ?? "" });
          } catch {
            /* pop-ups can fail (e.g. some mobile browsers) — the in-app list still shows it */
          }
        }
      }
    } catch {
      /* offline or server unavailable — try again at the next interval; nothing is lost */
    }
  }, []);

  useEffect(() => {
    const first = setTimeout(poll, 0);
    const timer = setInterval(poll, POLL_MS);
    const onFocus = () => poll();
    window.addEventListener("focus", onFocus);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [poll]);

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

  async function act(id: string, kind: "dismiss" | "done") {
    setItems((list) => list.filter((i) => i.id !== id));
    if (kind === "dismiss") await dismissReminderAction(id);
    else await completeFromReminderAction(id);
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={format(t.reminders.open, { n: String(items.length) })}
        className="relative grid size-11 place-items-center rounded-full text-platinum hover:bg-surface"
      >
        <Icon name="bell" size={20} />
        {items.length > 0 && (
          <span className="absolute right-1.5 top-1.5 grid min-w-5 place-items-center rounded-full bg-platinum px-1 text-[11px] font-semibold text-bg" aria-hidden="true">
            {items.length}
          </span>
        )}
      </button>

      {open && (
        <div id={panelId} role="region" aria-label={t.reminders.title} className="absolute right-0 top-full z-40 mt-2 w-[min(92vw,360px)] overflow-hidden rounded-[var(--radius-md)] border border-hairline-strong bg-surface-raised shadow-2xl">
          <p className="border-b border-hairline px-4 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-text-soft">{t.reminders.title}</p>
          {items.length === 0 ? (
            <p className="px-4 py-6 text-sm text-text-soft">{t.reminders.none}</p>
          ) : (
            <ul className="max-h-80 divide-y divide-hairline overflow-y-auto">
              {items.map((r) => {
                const late = lateness(r.remindAt, locale);
                return (
                  <li key={r.id} className="px-4 py-3">
                    <Link href={`/activities/${r.id}`} onClick={() => setOpen(false)} className="block text-sm text-white hover:underline">
                      {r.title}
                    </Link>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-text-soft">
                      <span className={late ? "text-danger" : "text-platinum"}>{late ? format(t.reminders.late, { when: late }) : t.reminders.dueNow}</span>
                      {r.workspace && (
                        <span className="inline-flex items-center gap-1">
                          <span aria-hidden="true" className="size-2 rounded-full" style={{ background: WORKSPACE_COLORS[r.workspace.color] }} />
                          {r.workspace.name}
                        </span>
                      )}
                    </p>
                    <div className="mt-2 flex gap-2">
                      <button type="button" onClick={() => act(r.id, "done")} className="h-9 rounded-full border border-hairline-strong px-4 text-xs text-platinum hover:border-silver">
                        {t.reminders.done}
                      </button>
                      <button type="button" onClick={() => act(r.id, "dismiss")} className="h-9 rounded-full px-4 text-xs text-text-soft hover:text-white">
                        {t.reminders.dismiss}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="border-t border-hairline px-4 py-3 text-xs leading-relaxed text-text-soft">
            <p>{t.reminders.howItWorks}</p>
            {permission === "default" && (
              <button
                type="button"
                onClick={async () => {
                  await Notification.requestPermission();
                  rerender((n) => n + 1);
                }}
                className={cx("mt-2 inline-flex min-h-9 items-center gap-2 rounded-full border border-hairline-strong px-3 text-platinum hover:border-silver")}
              >
                <Icon name="bell" size={14} />
                {t.reminders.allowPopups}
              </button>
            )}
            {permission === "granted" && <p className="mt-2 text-success">{t.reminders.popupsOn}</p>}
            {permission === "denied" && <p className="mt-2">{t.reminders.popupsBlocked}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
