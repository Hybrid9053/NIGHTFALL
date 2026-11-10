"use client";

import { useActionState, useState } from "react";
import { FormAlert, SelectField, SubmitButton, TextField } from "@/components/forms/fields";
import { Icon } from "@/components/ui/icon";
import { cx } from "@/components/ui/primitives";
import type { Dictionary } from "@/i18n";
import { idleState } from "@/lib/form-state";
import { deleteTaskAction, updateTaskAction } from "@/server/actions/tasks";
import type { QuickAddTarget } from "./quick-add";

export interface EditableTask {
  id: string;
  title: string;
  notes: string;
  workspaceId: string;
  listId: string;
  dueDate: string;
  dueTime: string;
  remindAt: string; // local "YYYY-MM-DDTHH:MM" in the user's timezone
  priority: "low" | "normal" | "high";
}

export function TaskEditForm({
  t,
  task,
  targets,
  back,
  readOnly,
}: {
  t: Pick<Dictionary, "tasks" | "errors">;
  task: EditableTask;
  targets: QuickAddTarget[];
  back: string;
  readOnly: boolean;
}) {
  const [state, action] = useActionState(updateTaskAction, idleState);
  const [workspaceId, setWorkspaceId] = useState(task.workspaceId);
  const [priority, setPriority] = useState(task.priority);
  const [confirming, setConfirming] = useState(false);
  const v = (k: keyof EditableTask) => (state.status !== "idle" && state.values?.[k] !== undefined ? state.values[k]! : task[k]);
  const fe = (k: string) => (state.status === "error" && state.fields?.[k] ? t.errors[state.fields[k]!] : undefined);
  const lists = targets.find((w) => w.id === workspaceId)?.lists ?? [];
  const textarea =
    "min-h-28 w-full rounded-[var(--radius-sm)] border border-hairline-strong bg-bg px-4 py-3 text-[15px] text-platinum placeholder:text-text-soft/70 focus:border-silver focus:outline-none";
  const input =
    "h-11 w-full rounded-[var(--radius-sm)] border border-hairline-strong bg-bg px-3 text-[15px] text-platinum focus:border-silver focus:outline-none [color-scheme:dark] disabled:opacity-50";

  return (
    <div className="space-y-8">
      <form action={action} className="grid gap-6" noValidate>
        {state.status === "error" && state.error && <FormAlert>{t.errors[state.error]}</FormAlert>}
        {state.status === "success" && <FormAlert tone="success">{t.tasks.saved}</FormAlert>}
        <input type="hidden" name="id" value={task.id} />
        <input type="hidden" name="priority" value={priority} />
        <fieldset disabled={readOnly} className="grid gap-6">
          <TextField label={t.tasks.addLabel} name="title" required maxLength={300} defaultValue={v("title")} key={`t-${v("title")}`} error={fe("title")} />

          <label className="grid gap-2 text-sm">
            <span className="text-platinum">{t.tasks.notes}</span>
            <textarea name="notes" maxLength={5000} defaultValue={v("notes")} className={textarea} />
            {fe("notes") && <span className="text-xs text-danger">{fe("notes")}</span>}
          </label>

          <div className="grid gap-6 sm:grid-cols-2">
            {targets.length > 1 ? (
              <SelectField
                label={t.tasks.workspace}
                name="workspaceId"
                value={workspaceId}
                onChange={(e) => setWorkspaceId(e.target.value)}
                options={targets.map((w) => ({ value: w.id, label: w.name }))}
              />
            ) : (
              <input type="hidden" name="workspaceId" value={workspaceId} />
            )}
            {lists.length > 0 ? (
              <SelectField
                label={t.tasks.list}
                name="listId"
                defaultValue={workspaceId === task.workspaceId ? v("listId") : ""}
                key={`l-${workspaceId}`}
                options={[{ value: "", label: t.tasks.noList }, ...lists.map((l) => ({ value: l.id, label: l.name }))]}
              />
            ) : (
              <input type="hidden" name="listId" value="" />
            )}
            <label className="grid content-start gap-2 text-sm">
              <span className="text-platinum">{t.tasks.dueDate}</span>
              <input type="date" name="dueDate" defaultValue={v("dueDate")} className={input} />
              {fe("dueDate") && <span className="text-xs text-danger">{fe("dueDate")}</span>}
            </label>
            <label className="grid content-start gap-2 text-sm">
              <span className="text-platinum">{t.tasks.dueTime}</span>
              <input type="time" name="dueTime" defaultValue={v("dueTime")} className={input} />
              {fe("dueTime") && <span className="text-xs text-danger">{fe("dueTime")}</span>}
            </label>
            <label className="grid content-start gap-2 text-sm sm:col-span-2">
              <span className="text-platinum">{t.tasks.reminder}</span>
              <input type="datetime-local" name="remindAt" defaultValue={v("remindAt")} className={cx(input, "sm:max-w-xs")} />
              <span className="text-xs text-text-soft">{t.tasks.reminderNote}</span>
              {fe("remindAt") && <span className="text-xs text-danger">{fe("remindAt")}</span>}
            </label>
          </div>

          <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm text-platinum">{t.tasks.priority}</legend>
            <div className="flex max-w-md gap-2">
              {(["low", "normal", "high"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-pressed={priority === p}
                  onClick={() => setPriority(p)}
                  className={cx(
                    "h-11 flex-1 rounded-full border text-sm transition-colors",
                    priority === p ? "border-silver bg-surface-raised text-white" : "border-hairline-strong text-text-soft hover:text-platinum",
                  )}
                >
                  {{ low: t.tasks.priorityLow, normal: t.tasks.priorityNormal, high: t.tasks.priorityHigh }[p]}
                </button>
              ))}
            </div>
          </fieldset>
        </fieldset>
        {!readOnly && (
          <div>
            <SubmitButton label={t.tasks.save} pendingLabel={t.tasks.saving} />
          </div>
        )}
      </form>

      {!readOnly && (
        <div className="border-t border-hairline pt-6">
          {!confirming ? (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="inline-flex h-11 items-center gap-2 rounded-full border border-danger/40 px-5 text-sm text-danger hover:bg-danger/10"
            >
              <Icon name="trash" size={16} />
              {t.tasks.delete}
            </button>
          ) : (
            <form action={deleteTaskAction} className="flex flex-wrap items-center gap-3" role="alertdialog" aria-label={t.tasks.deleteConfirm}>
              <input type="hidden" name="id" value={task.id} />
              <input type="hidden" name="back" value={back} />
              <p className="w-full text-sm text-platinum">{t.tasks.deleteConfirm}</p>
              <SubmitButton label={t.tasks.deleteYes} pendingLabel={t.tasks.saving} variant="danger" />
              <button type="button" onClick={() => setConfirming(false)} className="h-11 rounded-full px-5 text-sm text-text-soft hover:text-white" autoFocus>
                {t.tasks.cancel}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
