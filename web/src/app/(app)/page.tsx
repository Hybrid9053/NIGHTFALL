import Link from "next/link";
import { FormAlert } from "@/components/forms/fields";
import { QuickAdd } from "@/components/tasks/quick-add";
import { TaskSection } from "@/components/tasks/task-section";
import { Icon } from "@/components/ui/icon";
import { cx } from "@/components/ui/primitives";
import { StarterPicker } from "@/components/workspaces/starter-picker";
import { WORKSPACE_COLORS } from "@/lib/starters";
import { format } from "@/i18n";
import { longDate } from "@/lib/dates";
import { getRequestI18n, requireOnboardedViewer } from "@/server/auth";
import { getMyDay } from "@/server/tasks";
import { getQuickAddTargets, listWorkspaces } from "@/server/workspaces";

/**
 * My Day — the home screen. Answers "what do I need to do today?" in one glance:
 * overdue, today, the next 7 days and progress. Items from different workspaces are always
 * labelled with their workspace and can be filtered (D-018).
 */
export default async function MyDayPage({ searchParams }: PageProps<"/">) {
  const viewer = await requireOnboardedViewer();
  const { locale, t } = await getRequestI18n();
  const sp = await searchParams;
  const { active, archived, deleted } = await listWorkspaces();
  const filter = typeof sp.w === "string" && active.some((w) => w.id === sp.w) ? sp.w : undefined;
  const [day, targets] = await Promise.all([getMyDay(filter), getQuickAddTargets()]);

  const name = viewer.profile.fullName?.split(" ")[0] ?? "";
  const greeting = format(day.hour < 12 ? t.myDay.greetingMorning : day.hour < 17 ? t.myDay.greetingAfternoon : t.myDay.greetingEvening, { name });
  const back = filter ? `/?w=${filter}` : "/";
  const pct = day.progress.total ? Math.round((day.progress.done / day.progress.total) * 100) : 0;

  return (
    <div className="mx-auto max-w-3xl">
      {sp.notice === "password-updated" && (
        <div className="mb-6">
          <FormAlert tone="success">{t.auth.passwordUpdated}</FormAlert>
        </div>
      )}
      {sp.notice === "task-deleted" && (
        <div className="mb-6">
          <FormAlert tone="info">{t.tasks.deleted}</FormAlert>
        </div>
      )}

      <header className="mb-8">
        <p className="text-sm text-text-soft">{longDate(day.today, locale)}</p>
        <h1 className="mt-1 text-3xl font-light tracking-tight text-white sm:text-4xl">{greeting}</h1>
        {active.length > 0 && <p className="mt-2 text-base text-text-soft">{t.myDay.question}</p>}
      </header>

      {active.length === 0 ? (
        <section aria-labelledby="welcome" className="space-y-5">
          {archived.length + deleted.length > 0 ? (
            <div className="nf-card p-6">
              <h2 id="welcome" className="text-xl font-light text-white">
                {t.onboarding.noActiveTitle}
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-text-soft">{t.onboarding.noActiveBody}</p>
              <Link href="/workspaces" className="mt-4 inline-flex h-11 items-center rounded-full border border-hairline-strong px-5 text-sm text-platinum hover:border-silver">
                {t.onboarding.goToWorkspaces}
              </Link>
            </div>
          ) : (
            <div className="nf-card p-6">
              <h2 id="welcome" className="text-xl font-light text-white">
                {t.onboarding.title}
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-text-soft">{t.onboarding.body}</p>
            </div>
          )}
          <StarterPicker t={t} />
        </section>
      ) : (
        <div className="space-y-8">
          <QuickAdd t={t} locale={locale} today={day.today} targets={targets} defaultWorkspaceId={filter} />

          {active.length > 1 && (
            <nav aria-label={t.myDay.filterLabel} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
              <FilterChip href="/" active={!filter} label={t.myDay.all} />
              {active.map((w) => (
                <FilterChip key={w.id} href={`/?w=${w.id}`} active={filter === w.id} label={w.name} color={WORKSPACE_COLORS[w.color]} />
              ))}
            </nav>
          )}

          {day.progress.total > 0 && (
            <div className="px-2">
              <div className="mb-2 flex items-center justify-between text-sm">
                <span className="text-platinum">{format(t.myDay.progress, { done: String(day.progress.done), total: String(day.progress.total) })}</span>
                <span className="text-text-soft">{pct}%</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-surface-raised" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={t.myDay.doneToday}>
                <div className="h-full rounded-full bg-silver transition-[width] duration-300" style={{ width: `${pct}%` }} />
              </div>
            </div>
          )}

          <TaskSection title={t.myDay.overdue} tone="danger" tasks={day.overdue} t={t} locale={locale} today={day.today} back={back} showWorkspace={!filter} />
          <TaskSection title={t.myDay.today} tasks={day.dueToday} empty={t.myDay.allClear} t={t} locale={locale} today={day.today} back={back} showWorkspace={!filter} />
          <TaskSection title={t.myDay.upcoming} tasks={day.upcoming} empty={t.myDay.nothingUpcoming} t={t} locale={locale} today={day.today} back={back} showWorkspace={!filter} />
          <TaskSection title={t.myDay.doneToday} tasks={day.doneToday} t={t} locale={locale} today={day.today} back={back} showWorkspace={!filter} />

          <div className="px-2">
            <Link href={filter ? `/tasks?w=${filter}` : "/tasks"} className="inline-flex min-h-11 items-center gap-2 text-sm text-text-soft underline-offset-4 hover:text-white hover:underline">
              <Icon name="list" size={16} />
              {t.myDay.seeAll}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

function FilterChip({ href, active, label, color }: { href: string; active: boolean; label: string; color?: string }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cx(
        "inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm transition-colors",
        active ? "border-silver bg-surface-raised text-white" : "border-hairline-strong text-text-soft hover:text-platinum",
      )}
    >
      {color && <span aria-hidden="true" className="size-2 rounded-full" style={{ background: color }} />}
      {label}
    </Link>
  );
}
