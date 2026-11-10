import type { Metadata } from "next";
import Link from "next/link";
import { FormAlert, SubmitButton } from "@/components/forms/fields";
import { ActivitySection } from "@/components/activities/activity-section";
import { QuickAdd } from "@/components/activities/quick-add";
import { Icon } from "@/components/ui/icon";
import { WorkspaceIconBox } from "@/components/workspaces/workspace-badge";
import { format } from "@/i18n";
import { unarchiveWorkspaceAction } from "@/server/actions/workspaces";
import { getRequestI18n } from "@/server/auth";
import { isOpen } from "@/lib/activities";
import { getActivities, groupByWhen } from "@/server/activities";
import { getWorkspace } from "@/server/workspaces";

export const metadata: Metadata = { title: "Workspace" };

/** One workspace: its tasks grouped by list. The active workspace is always named at the top. */
export default async function WorkspacePage({ params, searchParams }: PageProps<"/w/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const ws = await getWorkspace(id); // 404 for unknown / foreign / deleted ids
  const [{ locale, t }, { today, hour, items }] = await Promise.all([getRequestI18n(), getActivities({ workspaceId: ws.id, includeArchived: true })]);
  const groups = groupByWhen(items, today);
  const showDone = sp.done === "1";
  const back = `/w/${ws.id}${showDone ? "?done=1" : ""}`;
  const open = items.filter((i) => isOpen(i.status));
  const byList = ws.lists.map((l) => ({ ...l, tasks: open.filter((task) => task.listId === l.id) }));
  const noList = open.filter((task) => !task.listId || !ws.lists.some((l) => l.id === task.listId));
  const common = { t, locale, today, back, showOrigin: false };

  return (
    <div className="mx-auto max-w-3xl">
      {sp.created === "1" && (
        <div className="mb-6">
          <FormAlert tone="success">{t.workspaces.created}</FormAlert>
        </div>
      )}
      {sp.restored === "1" && (
        <div className="mb-6">
          <FormAlert tone="success">{t.workspaces.restored}</FormAlert>
        </div>
      )}

      <header className="mb-8 flex items-start gap-4">
        <WorkspaceIconBox icon={ws.icon} color={ws.color} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="text-xs uppercase tracking-[0.16em] text-text-soft">{t.switcher.label}</p>
          <h1 className="break-words text-3xl font-light tracking-tight text-white sm:text-4xl">{ws.name}</h1>
          {ws.description && <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-text-soft">{ws.description}</p>}
        </div>
        {ws.role === "owner" && (
          <Link
            href={`/w/${ws.id}/settings`}
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-hairline-strong px-4 text-sm text-text-soft hover:border-silver hover:text-white"
          >
            <Icon name="settings" size={16} />
            <span className="hidden sm:inline">{t.workspaces.openSettings}</span>
            <span className="sr-only sm:hidden">{t.workspaces.openSettings}</span>
          </Link>
        )}
      </header>

      {ws.status === "archived" && (
        <div className="mb-8 flex flex-wrap items-center gap-4 rounded-[var(--radius-sm)] border border-hairline-strong bg-surface px-4 py-3">
          <p className="flex-1 text-sm text-platinum">{t.workspaces.archivedNotice}</p>
          {ws.role === "owner" && (
            <form action={unarchiveWorkspaceAction}>
              <input type="hidden" name="id" value={ws.id} />
              <SubmitButton label={t.workspaces.bringBack} pendingLabel={t.status.loading} variant="secondary" />
            </form>
          )}
        </div>
      )}

      <div className="space-y-8">
        {ws.canWrite && (
          <QuickAdd
            t={t}
            locale={locale}
            today={today}
            hour={hour}
            lockWorkspace
            defaultWorkspaceId={ws.id}
            targets={[{ id: ws.id, name: ws.name, color: ws.color, lists: ws.lists.map((l) => ({ id: l.id, name: l.name })) }]}
          />
        )}

        {open.length === 0 && <p className="px-2 text-sm text-text-soft">{t.tasks.empty}</p>}

        {open.length > 0 && <ActivitySection title={t.tasks.overdue} tone="danger" items={groups.overdue} {...common} />}
        {byList.map((l) => (
          <ActivitySection key={l.id} id={`list-${l.id}`} title={l.name} items={l.tasks} {...common} />
        ))}
        {open.length > 0 && byList.some((l) => l.tasks.length === 0) && (
          <p className="px-2 text-xs text-text-soft">
            {format(t.tasks.otherLists, { names: byList.filter((l) => l.tasks.length === 0).map((l) => l.name).join(" · ") })}
          </p>
        )}
        <ActivitySection title={ws.lists.length ? t.tasks.noList : t.tasks.title} items={noList} {...common} />

        {groups.closed.length > 0 && (
          <div className="space-y-3">
            <Link href={showDone ? `/w/${ws.id}` : `/w/${ws.id}?done=1`} className="inline-flex min-h-11 items-center px-2 text-sm text-text-soft underline-offset-4 hover:text-white hover:underline">
              {showDone ? t.tasks.hideDone : format(t.tasks.showDone, { count: String(groups.closed.length) })}
            </Link>
            {showDone && <ActivitySection title={t.tasks.done} items={groups.closed} {...common} />}
          </div>
        )}
      </div>
    </div>
  );
}
