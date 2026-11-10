import type { Metadata } from "next";
import Link from "next/link";
import { Icon, type IconName } from "@/components/ui/icon";
import { cx } from "@/components/ui/primitives";
import { WorkspaceTag } from "@/components/workspaces/workspace-badge";
import { format } from "@/i18n";
import { ACTIVITY_TYPES, isOpen, TYPE_ICON, type ActivityType } from "@/lib/activities";
import { addDays, dayHeading, isIsoDate, longDate, nowInZone, timeRange, weekDates } from "@/lib/dates";
import { getSchedule, type ActivityItem } from "@/server/activities";
import { getRequestI18n, requireOnboardedViewer } from "@/server/auth";

export const metadata: Metadata = { title: "Schedule" };

/**
 * Your schedule: a day or a week, everything with a date (events, deadlines, reminders,
 * dated tasks/goals). Repeating activities appear on each of their dates. All times are shown
 * in the timezone from the user's profile.
 */
export default async function SchedulePage({ searchParams }: PageProps<"/schedule">) {
  const { locale, t } = await getRequestI18n();
  const sp = await searchParams;
  const view = sp.view === "day" ? "day" : "week";
  const type = typeof sp.type === "string" && (ACTIVITY_TYPES as readonly string[]).includes(sp.type) ? (sp.type as ActivityType) : undefined;

  // anchor date defaults to today in the user's timezone
  const viewer = await requireOnboardedViewer();
  const anchor = typeof sp.date === "string" && isIsoDate(sp.date) ? sp.date : nowInZone(viewer.profile.timezone).date;
  const range = view === "day" ? [anchor] : weekDates(anchor);
  const { today, zone, days } = await getSchedule(range[0], range[range.length - 1], { types: type ? [type] : undefined });

  const step = view === "day" ? 1 : 7;
  const href = (next: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ view, date: anchor, type, ...next })) if (v) p.set(k, v);
    return `/schedule?${p}`;
  };
  const back = href({});
  const empty = range.every((d) => !days.get(d)?.length);

  return (
    <div className="mx-auto max-w-6xl">
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-light tracking-tight text-white sm:text-4xl">{t.schedule.title}</h1>
          <p className="mt-2 text-sm text-text-soft">{t.schedule.subtitle}</p>
        </div>
        <div role="tablist" aria-label={t.schedule.title} className="inline-flex w-fit rounded-full border border-hairline-strong p-1">
          {(["day", "week"] as const).map((v) => (
            <Link key={v} role="tab" aria-selected={view === v} href={href({ view: v })} className={cx("inline-flex h-9 items-center rounded-full px-4 text-sm", view === v ? "bg-surface-raised text-white" : "text-text-soft hover:text-platinum")}>
              {t.schedule[v]}
            </Link>
          ))}
        </div>
      </header>

      {/* date navigation */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Link href={href({ date: addDays(anchor, -step) })} aria-label={t.schedule.previous} className="grid size-11 place-items-center rounded-full border border-hairline-strong text-platinum hover:border-silver">
          <Icon name="arrowLeft" size={16} />
        </Link>
        <Link href={href({ date: today })} className="inline-flex h-11 items-center rounded-full border border-hairline-strong px-4 text-sm text-platinum hover:border-silver">
          {t.schedule.today}
        </Link>
        <Link href={href({ date: addDays(anchor, step) })} aria-label={t.schedule.next} className="grid size-11 place-items-center rounded-full border border-hairline-strong text-platinum hover:border-silver">
          <Icon name="arrowLeft" size={16} className="rotate-180" />
        </Link>
        <p className="ml-1 text-base text-white">
          {view === "day" ? longDate(anchor, locale) : `${longDate(range[0], locale)} – ${longDate(range[6], locale)}`}
        </p>
        <form action="/schedule" className="ml-auto flex items-center gap-2">
          <input type="hidden" name="view" value={view} />
          {type && <input type="hidden" name="type" value={type} />}
          <label className="sr-only" htmlFor="go-date">
            {t.schedule.goToDate}
          </label>
          <input id="go-date" type="date" name="date" defaultValue={anchor} className="h-11 rounded-[var(--radius-sm)] border border-hairline-strong bg-bg px-3 text-sm text-platinum [color-scheme:dark] focus:border-silver focus:outline-none" />
          <button type="submit" className="h-11 rounded-full border border-hairline-strong px-4 text-sm text-platinum hover:border-silver">
            {t.schedule.go}
          </button>
        </form>
      </div>

      <nav aria-label={t.schedule.filterType} className="nf-chips -mx-1 mb-2 flex gap-2 overflow-x-auto px-1 pb-1">
        <Chip href={href({ type: undefined })} active={!type} label={t.schedule.allTypes} />
        {ACTIVITY_TYPES.map((k) => (
          <Chip key={k} href={href({ type: k })} active={type === k} label={t.activity.types[k]} icon={TYPE_ICON[k]} />
        ))}
      </nav>
      <p className="mb-6 text-xs text-text-soft">{format(t.schedule.timezone, { tz: zone.replaceAll("_", " ") })}</p>

      {view === "day" ? (
        <DayList items={days.get(anchor) ?? []} empty={t.schedule.nothingDay} t={t} back={back} />
      ) : (
        <>
          {empty && <p className="mb-4 text-sm text-text-soft">{t.schedule.nothingWeek}</p>}
          <ol className="grid gap-2 2xl:grid-cols-7 2xl:gap-3">
            {range.map((d) => {
              const h = dayHeading(d, locale);
              const list = days.get(d) ?? [];
              return (
                <li key={d} className={cx("flex flex-col gap-2 rounded-[var(--radius-sm)] border p-3 sm:flex-row sm:items-start 2xl:min-h-48 2xl:flex-col", d === today ? "border-silver/60 bg-surface" : "border-hairline")}>
                  <Link href={href({ view: "day", date: d })} className="flex w-28 shrink-0 items-baseline gap-2 hover:underline 2xl:w-auto" aria-label={longDate(d, locale)}>
                    <span className="text-xs uppercase tracking-[0.12em] text-text-soft">{h.weekday}</span>
                    <span className={cx("text-lg font-light", d === today ? "text-white" : "text-platinum")}>{h.day}</span>
                    {d === today && <span className="text-[11px] text-silver">· {t.schedule.today}</span>}
                  </Link>
                  {list.length === 0 ? (
                    <p className="text-xs text-text-soft/70">—</p>
                  ) : (
                    <ul className="min-w-0 flex-1 space-y-1.5">
                      {list.map(({ item }) => (
                        <li key={`${item.id}-${d}`}>
                          <ScheduleChip item={item} t={t} back={back} compact />
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ol>
        </>
      )}
    </div>
  );
}

type T = Awaited<ReturnType<typeof getRequestI18n>>["t"];

function DayList({ items, empty, t, back }: { items: Array<{ item: ActivityItem }>; empty: string; t: T; back: string }) {
  if (items.length === 0) return <p className="rounded-[var(--radius-sm)] border border-dashed border-hairline-strong px-4 py-10 text-center text-sm text-text-soft">{empty}</p>;
  const allDay = items.filter(({ item }) => !item.view.start);
  const timed = items.filter(({ item }) => item.view.start);
  return (
    <div className="grid gap-6">
      {allDay.length > 0 && (
        <section aria-label={t.schedule.allDay}>
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-text-soft">{t.schedule.allDay}</h2>
          <ul className="grid gap-2">
            {allDay.map(({ item }) => (
              <li key={item.id}>
                <ScheduleChip item={item} t={t} back={back} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {timed.length > 0 && (
        <ul className="grid gap-2">
          {timed.map(({ item }) => (
            <li key={item.id} className="flex gap-4">
              <span className="w-24 shrink-0 pt-3 text-right text-sm tabular-nums text-platinum">{timeRange(item.view.start, item.type === "event" ? item.view.end : null)}</span>
              <div className="min-w-0 flex-1">
                <ScheduleChip item={item} t={t} back={back} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ScheduleChip({ item, t, back, compact = false }: { item: ActivityItem; t: T; back: string; compact?: boolean }) {
  const closed = !isOpen(item.status);
  return (
    <Link
      href={`/activities/${item.id}?back=${encodeURIComponent(back)}`}
      className={cx(
        "block rounded-[10px] border bg-surface-raised hover:border-silver/60",
        compact ? "px-2 py-1.5" : "px-3 py-2.5",
        item.type === "deadline" ? "border-danger/40" : item.type === "event" ? "border-silver/40" : "border-hairline-strong",
      )}
    >
      <span className={cx("flex items-start gap-1.5", compact ? "text-xs" : "text-sm")}>
        <Icon name={TYPE_ICON[item.type]} size={compact ? 12 : 14} className="mt-0.5 shrink-0 text-text-soft" />
        <span className={cx("min-w-0 break-words", closed ? "text-text-soft line-through" : "text-white")}>
          {compact && item.view.start && <span className="mr-1 tabular-nums text-platinum">{item.view.start}</span>}
          {item.title}
        </span>
      </span>
      {!compact && (
        <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-soft">
          <span>{t.activity.types[item.type]}</span>
          {item.workspace ? <WorkspaceTag name={item.workspace.name} color={item.workspace.color} /> : <span>{t.activity.personalTag}</span>}
          {item.repeat !== "none" && <span>{t.activity.repeat[item.repeat]}</span>}
        </span>
      )}
    </Link>
  );
}

function Chip({ href, active, label, icon }: { href: string; active: boolean; label: string; icon?: IconName }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cx("inline-flex min-h-9 shrink-0 items-center gap-2 rounded-full border px-4 text-xs transition-colors", active ? "border-silver bg-surface-raised text-white" : "border-hairline-strong text-text-soft hover:text-platinum")}
    >
      {icon && <Icon name={icon} size={13} />}
      {label}
    </Link>
  );
}
