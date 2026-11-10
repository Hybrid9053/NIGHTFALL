"use client";

import { useActionState, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Icon } from "@/components/ui/icon";
import { cx } from "@/components/ui/primitives";
import { WORKSPACE_COLORS, type WorkspaceColor } from "@/lib/starters";
import type { Dictionary } from "@/i18n";
import { format } from "@/i18n";
import { dueLabel, type IsoDate } from "@/lib/dates";
import { idleState } from "@/lib/form-state";
import { parseQuickAdd } from "@/lib/quick-add";
import { createTaskAction } from "@/server/actions/tasks";

export interface QuickAddTarget {
  id: string;
  name: string;
  color: WorkspaceColor;
  lists: Array<{ id: string; name: string }>;
}

type T = Pick<Dictionary, "tasks" | "errors" | "due">;

/**
 * Add a task in one line: "Pay rent tomorrow". Date words (EN/SW) are understood and shown
 * before saving, with a one-click undo. Everything else is optional under "More options".
 */
export function QuickAdd({
  t,
  locale,
  today,
  targets,
  defaultWorkspaceId,
  lockWorkspace = false,
}: {
  t: T;
  locale: string;
  today: IsoDate;
  targets: QuickAddTarget[];
  defaultWorkspaceId?: string;
  lockWorkspace?: boolean;
}) {
  const [state, action] = useActionState(createTaskAction, idleState);
  const [text, setText] = useState("");
  const [ignoreDate, setIgnoreDate] = useState(false);
  const [open, setOpen] = useState(false);
  const [workspaceId, setWorkspaceId] = useState(defaultWorkspaceId ?? targets[0]?.id ?? "");
  const [listId, setListId] = useState("");
  const [manualDate, setManualDate] = useState("");
  const [manualTime, setManualTime] = useState("");
  const [remindAt, setRemindAt] = useState("");
  const [priority, setPriority] = useState<"low" | "normal" | "high">("normal");
  const inputRef = useRef<HTMLInputElement>(null);
  const ids = { input: useId(), status: useId(), options: useId() };

  const parsed = useMemo(() => parseQuickAdd(text, today), [text, today]);
  const useParsed = !ignoreDate && parsed.dueDate !== null && !manualDate;
  const title = useParsed ? parsed.title : text.trim();
  const dueDate = manualDate || (useParsed ? parsed.dueDate : null) || "";
  const dueTime = manualTime || (useParsed ? parsed.dueTime : null) || "";
  const label = dueDate ? dueLabel(t, locale, today, dueDate, dueTime || null) : null;
  const lists = targets.find((w) => w.id === workspaceId)?.lists ?? [];

  // Reset after a successful add, keep focus for the next task.
  const [lastState, setLastState] = useState(state);
  if (state !== lastState) {
    setLastState(state);
    if (state.status === "success") {
      setText("");
      setIgnoreDate(false);
      setManualDate("");
      setManualTime("");
      setRemindAt("");
      setPriority("normal");
    }
  }
  useEffect(() => {
    if (state.status === "success") inputRef.current?.focus();
  }, [state]);

  if (targets.length === 0) {
    return (
      <div className="nf-card flex flex-col items-start gap-3 p-5 text-sm text-text-soft sm:flex-row sm:items-center sm:justify-between">
        <p>{t.tasks.noWorkspaceYet}</p>
      </div>
    );
  }

  const fieldError = (k: string) => (state.status === "error" && state.fields?.[k] ? t.errors[state.fields[k]!] : undefined);
  const formError = state.status === "error" ? (state.error ? t.errors[state.error] : Object.values(state.fields ?? {}).map((k) => t.errors[k!])[0]) : undefined;
  const ws = targets.find((w) => w.id === workspaceId);

  return (
    <form action={action} className="nf-card p-3 sm:p-4" aria-describedby={ids.status}>
      {/* values actually submitted */}
      <input type="hidden" name="title" value={title} />
      <input type="hidden" name="dueDate" value={dueDate} />
      <input type="hidden" name="dueTime" value={dueTime} />
      <input type="hidden" name="workspaceId" value={workspaceId} />
      <input type="hidden" name="listId" value={listId} />
      <input type="hidden" name="remindAt" value={remindAt} />
      <input type="hidden" name="priority" value={priority} />

      <div className="flex items-center gap-2">
        <label htmlFor={ids.input} className="sr-only">
          {t.tasks.addLabel}
        </label>
        <span aria-hidden="true" className="hidden size-9 shrink-0 place-items-center rounded-full border border-dashed border-hairline-strong text-text-soft sm:grid">
          <Icon name="plus" size={16} />
        </span>
        <input
          ref={inputRef}
          id={ids.input}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setIgnoreDate(false);
          }}
          maxLength={400}
          autoComplete="off"
          placeholder={t.tasks.addPlaceholder}
          aria-invalid={formError ? true : undefined}
          className="h-12 min-w-0 flex-1 rounded-[var(--radius-sm)] bg-transparent px-2 text-[16px] text-white placeholder:text-text-soft/70 focus:outline-none"
        />
        <AddButton disabled={!title} label={t.tasks.add} pendingLabel={t.tasks.adding} />
      </div>

      {/* what we understood + workspace in use */}
      <div className="mt-2 flex flex-wrap items-center gap-2 px-1 sm:pl-12">
        {ws && !lockWorkspace && (
          <span className="inline-flex items-center gap-1.5 text-xs text-text-soft">
            <span aria-hidden="true" className="size-2 rounded-full" style={{ background: WORKSPACE_COLORS[ws.color] }} />
            {ws.name}
          </span>
        )}
        {label && (
          <span className="inline-flex items-center gap-1 rounded-full border border-silver/40 bg-surface-raised py-0.5 pl-2.5 pr-1 text-xs text-platinum">
            <Icon name="calendar" size={13} className="text-silver" />
            {format(t.tasks.understood, { when: label.text })}
            {useParsed && (
              <button
                type="button"
                onClick={() => setIgnoreDate(true)}
                className="ml-1 grid size-6 place-items-center rounded-full text-text-soft hover:bg-surface hover:text-white"
                aria-label={t.tasks.keepAsText}
                title={t.tasks.keepAsText}
              >
                <Icon name="close" size={12} />
              </button>
            )}
          </span>
        )}
        {priority === "high" && (
          <span className="inline-flex items-center gap-1 text-xs text-danger">
            <Icon name="flag" size={13} />
            {t.tasks.highPriority}
          </span>
        )}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls={ids.options}
          className="ml-auto inline-flex min-h-9 items-center gap-1 rounded-full px-3 text-xs text-text-soft hover:bg-surface hover:text-platinum"
        >
          {open ? t.tasks.fewerOptions : t.tasks.moreOptions}
          <Icon name="chevron" size={14} className={open ? "rotate-180" : undefined} />
        </button>
      </div>

      {open && (
        <div id={ids.options} className="mt-3 grid gap-4 border-t border-hairline px-1 pt-4 sm:grid-cols-2 sm:pl-12">
          {!lockWorkspace && (
            <Field label={t.tasks.workspace}>
              <select
                value={workspaceId}
                onChange={(e) => {
                  setWorkspaceId(e.target.value);
                  setListId("");
                }}
                className={selectClass}
              >
                {targets.map((w) => (
                  <option key={w.id} value={w.id} className="bg-surface-raised">
                    {w.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {lists.length > 0 && (
            <Field label={t.tasks.list}>
              <select value={listId} onChange={(e) => setListId(e.target.value)} className={selectClass}>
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
          )}
          <Field label={t.tasks.dueDate} error={fieldError("dueDate")}>
            <input type="date" value={dueDate} onChange={(e) => setManualDate(e.target.value)} className={selectClass} />
          </Field>
          <Field label={t.tasks.dueTime} error={fieldError("dueTime")}>
            <input type="time" value={dueTime} onChange={(e) => setManualTime(e.target.value)} className={selectClass} />
          </Field>
          <Field label={t.tasks.reminder} hint={t.tasks.reminderNote} error={fieldError("remindAt")}>
            <input type="datetime-local" value={remindAt} onChange={(e) => setRemindAt(e.target.value)} className={selectClass} />
          </Field>
          <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm text-platinum">{t.tasks.priority}</legend>
            <div className="flex gap-2">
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
        </div>
      )}

      <p id={ids.status} role="status" aria-live="polite" className="min-h-0 px-1 sm:pl-12">
        {state.status === "success" && <span className="mt-2 block text-xs text-success">{t.tasks.added}</span>}
        {formError && <span className="mt-2 block text-xs text-danger">{formError}</span>}
      </p>
    </form>
  );
}

const selectClass =
  "h-11 w-full rounded-[var(--radius-sm)] border border-hairline-strong bg-bg px-3 text-[15px] text-platinum focus:border-silver focus:outline-none [color-scheme:dark]";

function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <label className="grid content-start gap-2 text-sm">
      <span className="text-platinum">{label}</span>
      {children}
      {error ? <span className="text-xs text-danger">{error}</span> : hint ? <span className="text-xs text-text-soft">{hint}</span> : null}
    </label>
  );
}

function AddButton({ disabled, label, pendingLabel }: { disabled: boolean; label: string; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={disabled || pending}
      className="nf-sheen inline-flex h-11 shrink-0 items-center justify-center rounded-full px-5 text-sm font-medium text-bg transition-[filter,opacity] hover:brightness-110 disabled:opacity-40"
    >
      {pending ? pendingLabel : label}
    </button>
  );
}
