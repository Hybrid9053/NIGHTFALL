import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SubmitButton } from "@/components/forms/fields";
import { Icon } from "@/components/ui/icon";
import { Card, SectionHeader } from "@/components/ui/primitives";
import { ListsManager, WorkspaceDetailsForm } from "@/components/workspaces/workspace-settings-forms";
import { archiveWorkspaceAction, moveWorkspaceToBinAction, unarchiveWorkspaceAction } from "@/server/actions/workspaces";
import { getRequestI18n } from "@/server/auth";
import { getWorkspace } from "@/server/workspaces";

export const metadata: Metadata = { title: "Workspace settings" };

/** Owner-only settings. Destructive actions are reversible (archive, Recently deleted). */
export default async function WorkspaceSettingsPage({ params }: PageProps<"/w/[id]/settings">) {
  const { id } = await params;
  const ws = await getWorkspace(id);
  if (ws.role !== "owner") notFound();
  const { t } = await getRequestI18n();
  const archived = ws.status === "archived";

  return (
    <div className="mx-auto max-w-2xl">
      <Link href={`/w/${ws.id}`} className="mb-6 inline-flex min-h-11 items-center gap-2 text-sm text-text-soft hover:text-white">
        <Icon name="arrowLeft" size={16} />
        {t.wsSettings.back}
      </Link>
      <h1 className="text-3xl font-light tracking-tight text-white">{t.wsSettings.title}</h1>
      <p className="mb-10 mt-2 text-text-soft">{ws.name}</p>

      <div className="grid gap-10">
        <section aria-labelledby="details-h">
          <SectionHeader id="details-h" title={t.wsSettings.details} />
          <Card className="p-6 sm:p-8">
            {archived ? <p className="text-sm text-text-soft">{t.workspaces.archivedNotice}</p> : <WorkspaceDetailsForm t={t} ws={ws} />}
          </Card>
        </section>

        {!archived && (
          <section aria-labelledby="lists-h">
            <SectionHeader id="lists-h" title={t.wsSettings.lists} />
            <p className="-mt-2 mb-4 text-sm text-text-soft">{t.wsSettings.listsHint}</p>
            <Card className="p-4 sm:p-6">
              <ListsManager t={t} workspaceId={ws.id} lists={ws.lists} />
            </Card>
          </section>
        )}

        <section aria-labelledby="archive-h">
          <SectionHeader id="archive-h" title={t.wsSettings.archiveTitle} />
          <Card className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-md text-sm leading-relaxed text-text-soft">{t.wsSettings.archiveHint}</p>
            <form action={archived ? unarchiveWorkspaceAction : archiveWorkspaceAction}>
              <input type="hidden" name="id" value={ws.id} />
              <SubmitButton label={archived ? t.wsSettings.unarchive : t.wsSettings.archive} pendingLabel={t.wsSettings.saving} variant="secondary" />
            </form>
          </Card>
        </section>

        <section aria-labelledby="delete-h">
          <SectionHeader id="delete-h" title={t.wsSettings.deleteTitle} />
          <Card className="flex flex-col gap-4 border-danger/25 p-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-md text-sm leading-relaxed text-text-soft">{t.wsSettings.deleteHint}</p>
            <form action={moveWorkspaceToBinAction}>
              <input type="hidden" name="id" value={ws.id} />
              <SubmitButton label={t.wsSettings.delete} pendingLabel={t.wsSettings.saving} variant="danger" />
            </form>
          </Card>
        </section>
      </div>
    </div>
  );
}
