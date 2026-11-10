import type { Metadata } from "next";
import Link from "next/link";
import { FormAlert } from "@/components/forms/fields";
import { QuickAdd } from "@/components/tasks/quick-add";
import { TaskSection } from "@/components/tasks/task-section";
import { PageHeader, cx } from "@/components/ui/primitives";
import { WORKSPACE_COLORS } from "@/lib/starters";
import { format } from "@/i18n";
import { getRequestI18n } from "@/server/auth";
import { getTasks } from "@/server/tasks";
import { getQuickAddTargets, listWorkspaces } from "@/server/workspaces";

export const metadata: Metadata = { title: "Tasks" };

/** All tasks, grouped by when they are due. Filter by workspace; completed ones on request. */
export default async function TasksPage({ searchParams }: PageProps<"/tasks">) {
  const { locale, t } = await getRequestI18n();
  const sp = await searchParams;
  const { active } = await listWorkspaces();
  const filter = typeof sp.w === "string" && active.some((w) => w.id === sp.w) ? sp.w : undefined;
  const showDone = sp.done === "1";
  const [{ today, groups }, targets] = await Promise.all([getTasks({ workspaceId: filter }), getQuickAddTargets()]);
  const qs = (extra: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ w: filter, done: showDone ? "1" : undefined, ...extra })) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/tasks?${s}` : "/tasks";
  };
  const back = qs({});
  const openCount = groups.overdue.length + groups.today.length + groups.upcoming.length + groups.later.length + groups.noDate.length;
  const common = { t, locale, today, back, showWorkspace: !filter };

  return (
    <div className="mx-auto max-w-3xl">
      {sp.notice === "task-deleted" && (
        <div className="mb-6">
          <FormAlert tone="info">{t.tasks.deleted}</FormAlert>
        </div>
      )}
      <PageHeader title={t.tasks.title} description={t.tasks.subtitle} />
      <div className="space-y-8">
        <QuickAdd t={t} locale={locale} today={today} targets={targets} defaultWorkspaceId={filter} />

        {active.length > 1 && (
          <nav aria-label={t.myDay.filterLabel} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            <Chip href={qs({ w: undefined })} active={!filter} label={t.myDay.all} />
            {active.map((w) => (
              <Chip key={w.id} href={qs({ w: w.id })} active={filter === w.id} label={w.name} color={WORKSPACE_COLORS[w.color]} />
            ))}
          </nav>
        )}

        {openCount === 0 && !showDone && active.length > 0 && <p className="px-2 text-sm text-text-soft">{t.tasks.empty}</p>}

        <TaskSection title={t.tasks.overdue} tone="danger" tasks={groups.overdue} {...common} />
        <TaskSection title={t.tasks.today} tasks={groups.today} {...common} />
        <TaskSection title={t.tasks.upcoming} tasks={groups.upcoming} {...common} />
        <TaskSection title={t.tasks.later} tasks={groups.later} {...common} />
        <TaskSection title={t.tasks.noDate} tasks={groups.noDate} {...common} />

        {groups.done.length > 0 && (
          <div className="space-y-3">
            <Link href={qs({ done: showDone ? undefined : "1" })} className="inline-flex min-h-11 items-center px-2 text-sm text-text-soft underline-offset-4 hover:text-white hover:underline">
              {showDone ? t.tasks.hideDone : format(t.tasks.showDone, { count: String(groups.done.length) })}
            </Link>
            {showDone && <TaskSection title={t.tasks.done} tasks={groups.done} {...common} />}
          </div>
        )}
      </div>
    </div>
  );
}

function Chip({ href, active, label, color }: { href: string; active: boolean; label: string; color?: string }) {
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
