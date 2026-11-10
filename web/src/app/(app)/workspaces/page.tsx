import type { Metadata } from "next";
import Link from "next/link";
import { FormAlert, SubmitButton } from "@/components/forms/fields";
import { Icon } from "@/components/ui/icon";
import { EmptyState, PageHeader, SectionHeader } from "@/components/ui/primitives";
import { DeleteForeverForm } from "@/components/workspaces/workspace-settings-forms";
import { WorkspaceIconBox } from "@/components/workspaces/workspace-badge";
import { format } from "@/i18n";
import { formatDate } from "@/lib/format";
import { restoreWorkspaceAction, unarchiveWorkspaceAction } from "@/server/actions/workspaces";
import { getRequestI18n, requireOnboardedViewer } from "@/server/auth";
import { listWorkspaces } from "@/server/workspaces";

export const metadata: Metadata = { title: "Workspaces" };

export default async function WorkspacesPage({ searchParams }: PageProps<"/workspaces">) {
  const viewer = await requireOnboardedViewer();
  const { locale, t } = await getRequestI18n();
  const { notice } = await searchParams;
  const { active, archived, deleted } = await listWorkspaces();
  const notices: Record<string, string> = {
    archived: t.workspaces.noticeArchived,
    binned: t.workspaces.noticeBinned,
    deleted: t.workspaces.noticeDeleted,
  };

  return (
    <div className="mx-auto max-w-4xl">
      {typeof notice === "string" && notices[notice] && (
        <div className="mb-6">
          <FormAlert tone="success">{notices[notice]}</FormAlert>
        </div>
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <PageHeader title={t.workspaces.title} description={t.workspaces.subtitle} />
        <Link
          href="/workspaces/new"
          className="nf-sheen mb-10 inline-flex h-11 w-fit shrink-0 items-center gap-2 rounded-full px-5 text-sm font-medium text-bg hover:brightness-110"
        >
          <Icon name="plus" size={16} />
          {t.workspaces.new}
        </Link>
      </div>

      {active.length === 0 ? (
        <EmptyState
          icon="layers"
          title={t.workspaces.empty}
          body={t.workspaces.emptyHint}
          action={
            <Link href="/workspaces/new" className="inline-flex h-11 items-center gap-2 rounded-full border border-hairline-strong px-5 text-sm text-platinum hover:border-silver">
              {t.workspaces.new}
            </Link>
          }
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {active.map((w) => (
            <li key={w.id}>
              <Link href={`/w/${w.id}`} className="nf-card group flex items-center gap-4 p-5 transition-colors hover:border-silver/60">
                <WorkspaceIconBox icon={w.icon} color={w.color} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base text-white">{w.name}</span>
                  <span className="block text-sm text-text-soft">{format(t.workspaces.toDo, { n: String(w.openTasks) })}</span>
                </span>
                <Icon name="chevron" size={16} className="-rotate-90 text-text-soft group-hover:text-white" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {archived.length > 0 && (
        <section className="mt-12" aria-labelledby="archived-h">
          <SectionHeader id="archived-h" title={t.workspaces.archived} />
          <p className="-mt-2 mb-4 text-sm text-text-soft">{t.workspaces.archivedHint}</p>
          <ul className="grid gap-2">
            {archived.map((w) => (
              <li key={w.id} className="flex flex-wrap items-center gap-4 rounded-[var(--radius-sm)] border border-hairline px-4 py-3">
                <WorkspaceIconBox icon={w.icon} color={w.color} size="sm" />
                <Link href={`/w/${w.id}`} className="min-w-0 flex-1 truncate text-platinum hover:underline">
                  {w.name}
                </Link>
                <form action={unarchiveWorkspaceAction}>
                  <input type="hidden" name="id" value={w.id} />
                  <SubmitButton label={t.workspaces.bringBack} pendingLabel={t.status.loading} variant="secondary" />
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      {deleted.length > 0 && (
        <section className="mt-12" aria-labelledby="bin-h">
          <SectionHeader id="bin-h" title={t.workspaces.bin} />
          <p className="-mt-2 mb-4 text-sm text-text-soft">{t.workspaces.binHint}</p>
          <ul className="grid gap-3">
            {deleted.map((w) => (
              <li key={w.id} className="rounded-[var(--radius-sm)] border border-hairline px-4 py-4">
                <div className="flex flex-wrap items-center gap-4">
                  <WorkspaceIconBox icon={w.icon} color={w.color} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-platinum">{w.name}</p>
                    <p className="text-xs text-text-soft">{format(t.workspaces.deletedOn, { date: formatDate(w.deletedAt!, locale, viewer.profile.timezone) })}</p>
                  </div>
                  <form action={restoreWorkspaceAction}>
                    <input type="hidden" name="id" value={w.id} />
                    <SubmitButton label={t.workspaces.restore} pendingLabel={t.status.loading} variant="secondary" />
                  </form>
                </div>
                <details className="mt-3">
                  <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm text-danger/90 hover:text-danger">{t.workspaces.deleteForever}</summary>
                  <div className="mt-3">
                    <DeleteForeverForm t={t} id={w.id} name={w.name} />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
