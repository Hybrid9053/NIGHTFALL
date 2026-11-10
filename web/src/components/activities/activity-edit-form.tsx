"use client";

import { useActionState, useState, type ReactNode } from "react";
import { FormAlert, SubmitButton, TextField } from "@/components/forms/fields";
import { Icon } from "@/components/ui/icon";
import { cx } from "@/components/ui/primitives";
import type { Dictionary } from "@/i18n";
import { ACTIVITY_STATUSES, ACTIVITY_TYPES, PRIORITIES, REPEAT_RULES, TYPE_ICON, type ActivityStatus, type ActivityType, type Priority, type RepeatRule } from "@/lib/activities";
import { idleState } from "@/lib/form-state";
import { deleteActivityAction, updateActivityAction } from "@/server/actions/activities";
import type { QuickAddTarget } from "./quick-add";

export interface EditableActivity {
  id: string;
  type: ActivityType;
  title: string;
  notes: string;
  workspaceId: string; // "" = personal
  listId: string;
  date: string;
  startTime: string;
  endTime: string;
  remindAt: string; // local "YYYY-MM-DDTHH:MM"
  priority: Priority;
  status: ActivityStatus;
  repeat: RepeatRule;
  repeatUntil: string;
}

const inputClass =
  "h-11 w-full rounded-[var(--radius-sm)] border border-hairline-strong bg-bg px-3 text-[15px] text-platinum focus:border-silver focus:outline-none [color-scheme:dark] disabled:opacity-50";

function Field({ label, error, hint, children, wide }: { label: string; error?: string; hint?: string; children: ReactNode; wide?: boolean }) {
  return (
    <label className={cx("grid content-start gap-2 text-sm", wide && "sm:col-span-2")}>
      <span className="text-platinum">{label}</span>
      {children}
      {error ? <span className="text-xs text-danger">{error}</span> : hint ? <span className="text-xs text-text-soft">{hint}</span> : null}
    </label>
  );
}

/** Edit any field; status and priority as large buttons; delete asks for confirmation. */
export function ActivityEditForm({
  t,
  item,
  targets,
  back,
  readOnly,
}: {
  t: Pick<Dictionary, "tasks" | "errors" | "activity" | "reminders">;
  item: EditableActivity;
  targets: QuickAddTarget[];
  back: string;
  readOnly: boolean;
}) {
  const [state, action] = useActionState(updateActivityAction, idleState);
  const [type, setType] = useState<ActivityType>(item.type);
  const [workspaceId, setWorkspaceId] = useState(item.workspaceId);
  const [priority, setPriority] = useState<Priority>(item.priority);
  const [status, setStatus] = useState<ActivityStatus>(item.status);
  const [repeat, setRepeat] = useState<RepeatRule>(item.repeat);
  const [confirming, setConfirming] = useState(false);
  const v = (k: keyof EditableActivity) => (state.status !== "idle" && state.values?.[k] !== undefined ? state.values[k]! : String(item[k]));
  const fe = (k: string) => (state.status === "error" && state.fields?.[k] ? t.errors[state.fields[k]!] : undefined);
  const lists = targets.find((w) => w.id === workspaceId)?.lists ?? [];

  return (
    <div className="space-y-8">
      <form action={action} className="grid gap-6" noValidate>
        {state.status === "error" && state.error && <FormAlert>{t.errors[state.error]}</FormAlert>}
        {state.status === "success" && <FormAlert tone="success">{t.tasks.saved}</FormAlert>}
        <input type="hidden" name="id" value={item.id} />
        <input type="hidden" name="type" value={type} />
        <input type="hidden" name="priority" value={priority} />
        <input type="hidden" name="status" value={status} />
        <input type="hidden" name="repeat" value={repeat} />

        <fieldset disabled={readOnly} className="grid gap-6">
          <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm text-platinum">{t.activity.kind}</legend>
            <div className="flex flex-wrap gap-2">
              {ACTIVITY_TYPES.map((k) => (
                <button key={k} type="button" aria-pressed={type === k} onClick={() => setType(k)} className={chip(type === k)}>
                  <Icon name={TYPE_ICON[k]} size={14} />
                  {t.activity.types[k]}
                </button>
              ))}
            </div>
          </fieldset>

          <TextField label={t.activity.title} name="title" required maxLength={300} defaultValue={v("title")} key={`t-${v("title")}`} error={fe("title")} />

          <Field label={t.activity.description} error={fe("notes")}>
            <textarea name="notes" maxLength={5000} defaultValue={v("notes")} className={cx(inputClass, "min-h-24 py-3")} />
          </Field>

          <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm text-platinum">{t.activity.status}</legend>
            <div className="flex flex-wrap gap-2">
              {ACTIVITY_STATUSES.map((s) => (
                <button key={s} type="button" aria-pressed={status === s} onClick={() => setStatus(s)} className={chip(status === s)}>
                  {t.activity.statuses[s]}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-6 sm:grid-cols-2">
            <Field label={t.activity.where}>
              <select name="workspaceId" value={workspaceId} onChange={(e) => setWorkspaceId(e.target.value)} className={inputClass}>
                <option value="" className="bg-surface-raised">
                  {t.activity.personal}
                </option>
                {targets.map((w) => (
                  <option key={w.id} value={w.id} className="bg-surface-raised">
                    {w.name}
                  </option>
                ))}
              </select>
            </Field>
            {lists.length > 0 ? (
              <Field label={t.tasks.list}>
                <select name="listId" defaultValue={workspaceId === item.workspaceId ? v("listId") : ""} key={`l-${workspaceId}`} className={inputClass}>
                  <option value="" className="bg-surface-raised">
                    {t.tasks.noList}
                  </option>
                  {lists.map((l) => (
                    <option key={l.id} value={l.id} className="bg-surface-raised">
                      {l.name}
                    </option>
                  ))}
                </select>
              </Field>
            ) : (
              <input type="hidden" name="listId" value="" />
            )}
            <Field label={type === "deadline" ? t.activity.dueDate : type === "goal" ? t.activity.targetDate : t.activity.date} error={fe("date")}>
              <input type="date" name="date" defaultValue={v("date")} className={inputClass} />
            </Field>
            <Field label={type === "event" ? t.activity.startTime : t.activity.time} error={fe("startTime")}>
              <input type="time" name="startTime" defaultValue={v("startTime")} className={inputClass} />
            </Field>
            {type === "event" ? (
              <Field label={t.activity.endTime} error={fe("endTime")}>
                <input type="time" name="endTime" defaultValue={v("endTime")} className={inputClass} />
              </Field>
            ) : (
              <input type="hidden" name="endTime" value="" />
            )}
            {type !== "reminder" ? (
              <Field label={t.tasks.reminder} hint={t.reminders.howItWorks} error={fe("remindAt")}>
                <input type="datetime-local" name="remindAt" defaultValue={v("remindAt")} className={inputClass} />
              </Field>
            ) : (
              <input type="hidden" name="remindAt" value="" />
            )}
            <Field label={t.activity.repeatLabel} error={fe("repeat")}>
              <select value={repeat} onChange={(e) => setRepeat(e.target.value as RepeatRule)} className={inputClass}>
                {REPEAT_RULES.map((r) => (
                  <option key={r} value={r} className="bg-surface-raised">
                    {t.activity.repeat[r]}
                  </option>
                ))}
              </select>
            </Field>
            {repeat !== "none" ? (
              <Field label={t.activity.repeatUntil} error={fe("repeatUntil")}>
                <input type="date" name="repeatUntil" defaultValue={v("repeatUntil")} className={inputClass} />
              </Field>
            ) : (
              <input type="hidden" name="repeatUntil" value="" />
            )}
          </div>

          <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm text-platinum">{t.activity.priority}</legend>
            <div className="flex flex-wrap gap-2">
              {PRIORITIES.map((p) => (
                <button key={p} type="button" aria-pressed={priority === p} onClick={() => setPriority(p)} className={chip(priority === p)}>
                  {t.activity.priorities[p]}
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
            <button type="button" onClick={() => setConfirming(true)} className="inline-flex h-11 items-center gap-2 rounded-full border border-danger/40 px-5 text-sm text-danger hover:bg-danger/10">
              <Icon name="trash" size={16} />
              {t.tasks.delete}
            </button>
          ) : (
            <form action={deleteActivityAction} className="flex flex-wrap items-center gap-3" role="alertdialog" aria-label={t.tasks.deleteConfirm}>
              <input type="hidden" name="id" value={item.id} />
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

function chip(active: boolean) {
  return cx(
    "inline-flex h-11 items-center gap-1.5 rounded-full border px-4 text-sm transition-colors",
    active ? "border-silver bg-surface-raised text-white" : "border-hairline-strong text-text-soft hover:text-platinum",
  );
}
