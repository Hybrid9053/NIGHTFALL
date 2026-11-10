import type { Metadata } from "next";
import Link from "next/link";
import { FormAlert } from "@/components/forms/fields";
import { TaskEditForm } from "@/components/tasks/task-edit-form";
import { Icon } from "@/components/ui/icon";
import { WorkspaceTag } from "@/components/workspaces/workspace-badge";
import { utcToZonedLocal } from "@/lib/dates";
import { safeNextLocal } from "@/lib/validation";
import { getRequestI18n, requireOnboardedViewer } from "@/server/auth";
import { getTask } from "@/server/tasks";
import { getQuickAddTargets } from "@/server/workspaces";

export const metadata: Metadata = { title: "Task" };

export default async function TaskPage({ params, searchParams }: PageProps<"/tasks/[id]">) {
  const viewer = await requireOnboardedViewer();
  const { id } = await params;
  const sp = await searchParams;
  const back = safeNextLocal(typeof sp.back === "string" ? sp.back : "/tasks", "/tasks");
  const [{ t }, task, targets] = await Promise.all([getRequestI18n(), getTask(id), getQuickAddTargets()]);

  return (
    <div className="mx-auto max-w-2xl">
      <Link href={back} className="mb-6 inline-flex min-h-11 items-center gap-2 text-sm text-text-soft hover:text-white">
        <Icon name="arrowLeft" size={16} />
        {t.tasks.back}
      </Link>
      <h1 className="text-3xl font-light tracking-tight text-white">{t.tasks.editTitle}</h1>
      <div className="mb-8 mt-2">
        <WorkspaceTag name={task.workspace.name} color={task.workspace.color} />
      </div>
      {!task.workspace.canWrite && (
        <div className="mb-6">
          <FormAlert tone="info">{t.errors.readOnly}</FormAlert>
        </div>
      )}
      <TaskEditForm
        t={t}
        back={back}
        readOnly={!task.workspace.canWrite}
        targets={targets.length ? targets : [{ id: task.workspace.id, name: task.workspace.name, color: task.workspace.color, lists: [] }]}
        task={{
          id: task.id,
          title: task.title,
          notes: task.notes ?? "",
          workspaceId: task.workspace.id,
          listId: task.listId ?? "",
          dueDate: task.dueDate ?? "",
          dueTime: task.dueTime?.slice(0, 5) ?? "",
          remindAt: task.remindAt ? utcToZonedLocal(task.remindAt, viewer.profile.timezone) : "",
          priority: task.priority,
        }}
      />
    </div>
  );
}
