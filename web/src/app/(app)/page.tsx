import Link from "next/link";
import { ActivitySection } from "@/components/activities/activity-section";
import { QuickAdd } from "@/components/activities/quick-add";
import { FormAlert } from "@/components/forms/fields";
import { Icon, type IconName } from "@/components/ui/icon";
import { cx } from "@/components/ui/primitives";
import { StarterPicker } from "@/components/workspaces/starter-picker";
import { WorkspaceIconBox } from "@/components/workspaces/workspace-badge";
import { format } from "@/i18n";
import { ACTIVITY_TYPES, TYPE_ICON, type ActivityType } from "@/lib/activities";
import { longDate } from "@/lib/dates";
import { WORKSPACE_COLORS } from "@/lib/starters";
import { getMyDay, type Scope } from "@/server/activities";
import { getRequestI18n, requireOnboardedViewer } from "@/server/auth";
import { getQuickAddTargets, listWorkspaces } from "@/server/workspaces";

/**
 * My Day — the home. "What do I need to do today?" in one glance, from every workspace and
 * personal life, each item labelled with where it comes from (D-018). Filters: workspace
 * (or Personal) and type. Works without any workspace (personal activities).
 */
export default async function MyDayPage({ searchParams }: PageProps<"/">) {
  const viewer = await requireOnboardedViewer();
  const { locale, t } = await getRequestI18n();
  const sp = await searchParams;
  const { active, archived, deleted } = await listWorkspaces();
  const w = typeof sp.w === "string" ? sp.w : undefined;
  const type = typeof sp.type === "string" && (ACTIVITY_TYPES as readonly string[]).includes(sp.type) ? (sp.type as ActivityType) : undefined;
  const wsFilter = w && active.some((x) => x.id === w) ? w : undefined;
  const scope: Scope = { workspaceId: wsFilter, personalOnly: w === "personal", types: type ? [type] : undefined };
  const [day, targets] = await Promise.all([getMyDay(scope), getQuickAddTargets()]);

  const name = viewer.profile.fullName?.split(" ")[0] ?? "";
  const greeting = format(day.hour < 12 ? t.myDay.greetingMorning : day.hour < 17 ? t.myDay.greetingAfternoon : t.myDay.greetingEvening, { name });
  const qs = (next: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ w, type, ...next })) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/?${s}` : "/";
  };
  const back = qs({});
  const pct = day.progress.total ? Math.round((day.progress.done / day.progress.total) * 100) : 0;
  const common = { t, locale, today: day.today, back, showOrigin: !wsFilter && w !== "personal" };

  return (
    <div className="mx-auto max-w-3xl">
      {sp.notice === "password-updated" && (
        <div className="mb-6">
          <FormAlert tone="success">{t.auth.passwordUpdated}</FormAlert>
        </div>
      )}
      {sp.notice === "deleted" && (
        <div className="mb-6">
          <FormAlert tone="info">{t.tasks.deleted}</FormAlert>
        </div>
      )}

      <header className="mb-6">
        <p className="text-sm text-text-soft">{longDate(day.today, locale)}</p>
        <h1 className="mt-1 text-3xl font-light tracking-tight text-white sm:text-4xl">{greeting}</h1>
        <p className="mt-2 text-base text-text-soft">{t.myDay.question}</p>
      </header>

      <div className="space-y-8">
        <QuickAdd t={t} locale={locale} today={day.today} hour={day.hour} targets={targets} defaultWorkspaceId={wsFilter ?? ""} />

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

        {day.progress.total > 0 && (
          <div className="px-2">
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="text-platinum">{format(t.myDay.progress, { done: String(day.progress.done), total: String(day.progress.total) })}</span>
              <span className="text-text-soft">{pct}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-surface-raised" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={t.myDay.doneToday}>
              <div className="h-full rounded-full bg-silver" style={{ width: `${pct}%` }} />
            </div>
          </div>
        )}

        <ActivitySection title={t.myDay.overdue} tone="danger" items={day.overdue} {...common} />
        <ActivitySection title={t.myDay.today} items={day.dueToday} empty={t.myDay.allClear} {...common} />
        <ActivitySection title={t.myDay.important} items={day.important} {...common} />
        <ActivitySection title={t.myDay.comingUp} items={day.upcoming} empty={t.myDay.nothingUpcoming} {...common} />
        <ActivitySection title={t.tasks.noDate} items={day.anytime} {...common} />
        {day.anytimeMore > 0 && (
          <Link href="/activities" className="-mt-6 inline-flex min-h-11 items-center px-2 text-sm text-text-soft underline-offset-4 hover:text-white hover:underline">
            {format(t.myDay.andMore, { n: String(day.anytimeMore) })}
          </Link>
        )}
        <ActivitySection title={t.myDay.doneToday} items={day.doneToday} {...common} />

        <div className="flex flex-wrap gap-x-6 px-2">
          <Link href="/schedule" className="inline-flex min-h-11 items-center gap-2 text-sm text-text-soft underline-offset-4 hover:text-white hover:underline">
            <Icon name="calendar" size={16} />
            {t.schedule.title}
          </Link>
          <Link href="/activities" className="inline-flex min-h-11 items-center gap-2 text-sm text-text-soft underline-offset-4 hover:text-white hover:underline">
            <Icon name="list" size={16} />
            {t.myDay.seeAll}
          </Link>
        </div>

        {active.length > 0 ? (
          <section aria-labelledby="ws-shortcuts" className="pt-2">
            <h2 id="ws-shortcuts" className="mb-3 px-2 text-xs font-semibold uppercase tracking-[0.16em] text-text-soft">
              {t.myDay.yourWorkspaces}
            </h2>
            <ul className="grid gap-2 sm:grid-cols-2">
              {active.map((x) => (
                <li key={x.id}>
                  <Link href={`/w/${x.id}`} className="flex min-h-14 items-center gap-3 rounded-[var(--radius-sm)] border border-hairline px-3 py-2 hover:border-hairline-strong">
                    <WorkspaceIconBox icon={x.icon} color={x.color} size="sm" />
                    <span className="min-w-0 flex-1 truncate text-sm text-platinum">{x.name}</span>
                    <span className="text-xs text-text-soft">{format(t.workspaces.toDo, { n: String(x.openTasks) })}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <section aria-labelledby="welcome" className="space-y-4 pt-2">
            <div className="nf-card p-6">
              <h2 id="welcome" className="text-xl font-light text-white">
                {archived.length + deleted.length > 0 ? t.onboarding.noActiveTitle : t.onboarding.title}
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-text-soft">{archived.length + deleted.length > 0 ? t.onboarding.noActiveBody : t.onboarding.body}</p>
              {archived.length + deleted.length > 0 && (
                <Link href="/workspaces" className="mt-4 inline-flex h-11 items-center rounded-full border border-hairline-strong px-5 text-sm text-platinum hover:border-silver">
                  {t.onboarding.goToWorkspaces}
                </Link>
              )}
            </div>
            <StarterPicker t={t} />
          </section>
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
