import type { Metadata } from "next";
import Link from "next/link";
import { ActivitySection } from "@/components/activities/activity-section";
import { QuickAdd } from "@/components/activities/quick-add";
import { FormAlert } from "@/components/forms/fields";
import { Icon, type IconName } from "@/components/ui/icon";
import { PageHeader, cx } from "@/components/ui/primitives";
import { format } from "@/i18n";
import { ACTIVITY_TYPES, TYPE_ICON, type ActivityType } from "@/lib/activities";
import { WORKSPACE_COLORS } from "@/lib/starters";
import { getActivities, groupByWhen, type Scope } from "@/server/activities";
import { getRequestI18n } from "@/server/auth";
import { getQuickAddTargets, listWorkspaces } from "@/server/workspaces";

export const metadata: Metadata = { title: "Activities" };

/** Everything, grouped by when it happens. Filter by where (workspace / Personal) and by type. */
export default async function ActivitiesPage({ searchParams }: PageProps<"/activities">) {
  const { locale, t } = await getRequestI18n();
  const sp = await searchParams;
  const { active } = await listWorkspaces();
  const w = typeof sp.w === "string" ? sp.w : undefined;
  const type = typeof sp.type === "string" && (ACTIVITY_TYPES as readonly string[]).includes(sp.type) ? (sp.type as ActivityType) : undefined;
  const wsFilter = w && active.some((x) => x.id === w) ? w : undefined;
  const showClosed = sp.done === "1";
  const scope: Scope = { workspaceId: wsFilter, personalOnly: w === "personal", types: type ? [type] : undefined };
  const [{ today, hour, items }, targets] = await Promise.all([getActivities(scope), getQuickAddTargets()]);
  const g = groupByWhen(items, today);
  const qs = (next: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ w, type, done: showClosed ? "1" : undefined, ...next })) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/activities?${s}` : "/activities";
  };
  const back = qs({});
  const common = { t, locale, today, back, showOrigin: !wsFilter && w !== "personal" };
  const openCount = g.overdue.length + g.today.length + g.upcoming.length + g.later.length + g.noDate.length;

  return (
    <div className="mx-auto max-w-3xl">
      {sp.notice === "deleted" && (
        <div className="mb-6">
          <FormAlert tone="info">{t.tasks.deleted}</FormAlert>
        </div>
      )}
      <PageHeader title={t.tasks.title} description={t.tasks.subtitle} />
      <div className="space-y-8">
        <QuickAdd t={t} locale={locale} today={today} hour={hour} targets={targets} defaultWorkspaceId={wsFilter ?? ""} />

        <div className="space-y-2">
          <nav aria-label={t.myDay.filterLabel} className="nf-chips -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            <Chip href={qs({ w: undefined })} active={!w} label={t.myDay.all} />
            <Chip href={qs({ w: "personal" })} active={w === "personal"} label={t.activity.personalTag} icon="user" />
            {active.map((x) => (
              <Chip key={x.id} href={qs({ w: x.id })} active={wsFilter === x.id} label={x.name} color={WORKSPACE_COLORS[x.color]} />
            ))}
          </nav>
          <nav aria-label={t.myDay.typeFilter} className="nf-chips -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            <Chip href={qs({ type: undefined })} active={!type} label={t.schedule.allTypes} small />
            {ACTIVITY_TYPES.map((k) => (
              <Chip key={k} href={qs({ type: k })} active={type === k} label={t.activity.types[k]} icon={TYPE_ICON[k]} small />
            ))}
          </nav>
        </div>

        {openCount === 0 && !showClosed && <p className="px-2 text-sm text-text-soft">{t.tasks.empty}</p>}
        <ActivitySection title={t.tasks.overdue} tone="danger" items={g.overdue} {...common} />
        <ActivitySection title={t.tasks.today} items={g.today} {...common} />
        <ActivitySection title={t.tasks.upcoming} items={g.upcoming} {...common} />
        <ActivitySection title={t.tasks.later} items={g.later} {...common} />
        <ActivitySection title={t.tasks.noDate} items={g.noDate} {...common} />

        {g.closed.length > 0 && (
          <div className="space-y-3">
            <Link href={qs({ done: showClosed ? undefined : "1" })} className="inline-flex min-h-11 items-center px-2 text-sm text-text-soft underline-offset-4 hover:text-white hover:underline">
              {showClosed ? t.tasks.hideDone : format(t.tasks.showDone, { count: String(g.closed.length) })}
            </Link>
            {showClosed && <ActivitySection title={t.tasks.done} items={g.closed} {...common} />}
          </div>
        )}
      </div>
    </div>
  );
}

function Chip({ href, active, label, color, icon, small }: { href: string; active: boolean; label: string; color?: string; icon?: IconName; small?: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cx(
        "inline-flex shrink-0 items-center gap-2 rounded-full border px-4 transition-colors",
        small ? "min-h-9 text-xs" : "min-h-10 text-sm",
        active ? "border-silver bg-surface-raised text-white" : "border-hairline-strong text-text-soft hover:text-platinum",
      )}
    >
      {color && <span aria-hidden="true" className="size-2 rounded-full" style={{ background: color }} />}
      {icon && <Icon name={icon} size={13} />}
      {label}
    </Link>
  );
}
