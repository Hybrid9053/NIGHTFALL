"use client";

import { useActionState, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Icon } from "@/components/ui/icon";
import { cx } from "@/components/ui/primitives";
import type { Dictionary } from "@/i18n";
import { format } from "@/i18n";
import { ACTIVITY_TYPES, needsDate, PRIORITIES, REPEAT_RULES, TYPE_ICON, type ActivityType, type Priority, type RepeatRule } from "@/lib/activities";
import { dueLabel, type IsoDate } from "@/lib/dates";
import { idleState } from "@/lib/form-state";
import { parseQuickAdd } from "@/lib/quick-add";
import { WORKSPACE_COLORS, type WorkspaceColor } from "@/lib/starters";
import { createActivityAction } from "@/server/actions/activities";

export interface QuickAddTarget {
  id: string;
  name: string;
  color: WorkspaceColor;
  lists: Array<{ id: string; name: string }>;
}

type T = Pick<Dictionary, "tasks" | "errors" | "due" | "activity" | "reminders">;

/**
 * Add anything in one line: choose what it is (task, reminder, event, deadline, goal), type it
 * in everyday words. Only the fields a type really needs are shown; the rest is under
 * "More options". Activities can be personal (no workspace).
 */
export function QuickAdd({
  t,
  locale,
  today,
  hour,
  targets,
  defaultWorkspaceId = "",
  lockWorkspace = false,
}: {
  t: T;
  locale: string;
  today: IsoDate;
  hour: number;
  targets: QuickAddTarget[];
  defaultWorkspaceId?: string;
  lockWorkspace?: boolean;
}) {
  const [state, action] = useActionState(createActivityAction, idleState);
  const [type, setType] = useState<ActivityType>("task");
  const [typeChosen, setTypeChosen] = useState(false);
  const [text, setText] = useState("");
  const [ignoreDate, setIgnoreDate] = useState(false);
  const [open, setOpen] = useState(false);
  const [workspaceId, setWorkspaceId] = useState(defaultWorkspaceId);
  const [listId, setListId] = useState("");
  const [manualDate, setManualDate] = useState("");
  const [manualStart, setManualStart] = useState("");
  const [endTime, setEndTime] = useState("");
  const [remindAt, setRemindAt] = useState("");
  const [priority, setPriority] = useState<Priority>("normal");
  const [repeat, setRepeat] = useState<RepeatRule>("none");
  const [repeatUntil, setRepeatUntil] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const ids = { input: useId(), status: useId(), options: useId() };

  const parsed = useMemo(() => parseQuickAdd(text, today), [text, today]);
  // "Remind me to…" suggests a reminder unless the user picked a type themselves
  const effectiveType: ActivityType = !typeChosen && parsed.suggestedType ? parsed.suggestedType : type;
  const useParsed = !ignoreDate && parsed.dueDate !== null && !manualDate;
  const title = useParsed || parsed.suggestedType ? parsed.title : text.trim();
  const nextHour = `${String(Math.min(hour + 1, 23)).padStart(2, "0")}:00`;
  const date = manualDate || (useParsed ? parsed.dueDate : null) || (needsDate(effectiveType) ? today : "") || "";
  const startTime = manualStart || (useParsed ? parsed.dueTime : null) || (effectiveType === "reminder" ? nextHour : "") || "";
  const label = date ? dueLabel(t, locale, today, date, startTime || null) : null;
  const lists = targets.find((w) => w.id === workspaceId)?.lists ?? [];
  const ws = targets.find((w) => w.id === workspaceId);

  const [lastState, setLastState] = useState(state);
  if (state !== lastState) {
    setLastState(state);
    if (state.status === "success") {
      setText("");
      setIgnoreDate(false);
      setManualDate("");
      setManualStart("");
      setEndTime("");
      setRemindAt("");
      setPriority("normal");
      setRepeat("none");
      setRepeatUntil("");
    }
  }
  useEffect(() => {
    if (state.status === "success") inputRef.current?.focus();
  }, [state]);

  const fieldError = (k: string) => (state.status === "error" && state.fields?.[k] ? t.errors[state.fields[k]!] : undefined);
  const formError = state.status === "error" ? (state.error ? t.errors[state.error] : Object.values(state.fields ?? {}).map((k) => t.errors[k!])[0]) : undefined;

  return (
    <form action={action} className="nf-card p-3 sm:p-4" aria-describedby={ids.status}>
      <input type="hidden" name="type" value={effectiveType} />
      <input type="hidden" name="title" value={title} />
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="startTime" value={startTime} />
      <input type="hidden" name="endTime" value={effectiveType === "event" ? endTime : ""} />
      <input type="hidden" name="workspaceId" value={workspaceId} />
      <input type="hidden" name="listId" value={listId} />
      <input type="hidden" name="remindAt" value={effectiveType === "reminder" ? "" : remindAt} />
      <input type="hidden" name="priority" value={priority} />
      <input type="hidden" name="repeat" value={repeat} />
      <input type="hidden" name="repeatUntil" value={repeat === "none" ? "" : repeatUntil} />

      {/* what is it? */}
      <div role="radiogroup" aria-label={t.activity.kind} className="nf-chips -mx-1 mb-2 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {ACTIVITY_TYPES.map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={effectiveType === k}
            onClick={() => {
              setType(k);
              setTypeChosen(true);
            }}
            className={cx(
              "inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm transition-colors",
              effectiveType === k ? "border-silver bg-surface-raised text-white" : "border-hairline-strong text-text-soft hover:text-platinum",
            )}
          >
            <Icon name={TYPE_ICON[k]} size={14} />
            {t.activity.types[k]}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-2">
        <label htmlFor={ids.input} className="sr-only">
          {t.activity.add[effectiveType]}
        </label>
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
          placeholder={t.activity.placeholder[effectiveType]}
          aria-invalid={formError ? true : undefined}
          className="h-12 min-w-0 flex-1 rounded-[var(--radius-sm)] bg-transparent px-2 text-[16px] text-white placeholder:text-text-soft/70 focus:outline-none"
        />
        <AddButton disabled={!title} label={t.tasks.add} pendingLabel={t.tasks.adding} />
      </div>

      {/* essentials for types that need a date/time — shown inline, prefilled */}
      {(effectiveType === "event" || effectiveType === "reminder" || effectiveType === "deadline") && (
        <div className="mt-2 grid grid-cols-2 gap-2 px-1 sm:grid-cols-4">
          <Field label={effectiveType === "deadline" ? t.activity.dueDate : t.activity.date} error={fieldError("date")}>
            <input type="date" value={date} onChange={(e) => setManualDate(e.target.value)} className={inputClass} />
          </Field>
          {effectiveType !== "deadline" && (
            <Field label={effectiveType === "event" ? t.activity.startTime : t.tasks.dueTime} error={fieldError("startTime")}>
              <input type="time" value={startTime} onChange={(e) => setManualStart(e.target.value)} className={inputClass} />
            </Field>
          )}
          {effectiveType === "event" && (
            <Field label={t.activity.endTime} error={fieldError("endTime")}>
              <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className={inputClass} />
            </Field>
          )}
        </div>
      )}
      {effectiveType === "reminder" && <p className="mt-2 px-1 text-xs text-text-soft">{t.reminders.howItWorks}</p>}

      <div className="mt-2 flex flex-wrap items-center gap-2 px-1">
        {!lockWorkspace && (
          <span className="inline-flex items-center gap-1.5 text-xs text-text-soft">
            <span aria-hidden="true" className="size-2 rounded-full" style={{ background: ws ? WORKSPACE_COLORS[ws.color] : "#6e6e6e" }} />
            {ws ? ws.name : t.activity.personalTag}
          </span>
        )}
        {label && effectiveType !== "event" && effectiveType !== "reminder" && effectiveType !== "deadline" && (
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
        {(priority === "high" || priority === "urgent") && (
          <span className="inline-flex items-center gap-1 text-xs text-danger">
            <Icon name="flag" size={13} />
            {t.activity.priorities[priority]}
          </span>
        )}
        {repeat !== "none" && (
          <span className="inline-flex items-center gap-1 text-xs text-platinum">
            <Icon name="undo" size={13} />
            {t.activity.repeat[repeat]}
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
        <div id={ids.options} className="mt-3 grid gap-4 border-t border-hairline px-1 pt-4 sm:grid-cols-2">
          {!lockWorkspace && (
            <Field label={t.activity.where}>
              <select
                value={workspaceId}
                onChange={(e) => {
                  setWorkspaceId(e.target.value);
                  setListId("");
                }}
                className={inputClass}
              >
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
          )}
          {lists.length > 0 && (
            <Field label={t.tasks.list}>
              <select value={listId} onChange={(e) => setListId(e.target.value)} className={inputClass}>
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
          {(effectiveType === "task" || effectiveType === "goal") && (
            <>
              <Field label={effectiveType === "goal" ? t.activity.targetDate : t.activity.dueDate} error={fieldError("date")}>
                <input type="date" value={date} onChange={(e) => setManualDate(e.target.value)} className={inputClass} />
              </Field>
              {effectiveType === "task" && (
                <Field label={t.activity.time} error={fieldError("startTime")}>
                  <input type="time" value={startTime} onChange={(e) => setManualStart(e.target.value)} className={inputClass} />
                </Field>
              )}
            </>
          )}
          {effectiveType !== "reminder" && (
            <Field label={t.tasks.reminder} hint={t.tasks.reminderNote} error={fieldError("remindAt")}>
              <input type="datetime-local" value={remindAt} onChange={(e) => setRemindAt(e.target.value)} className={inputClass} />
            </Field>
          )}
          <Field label={t.activity.repeatLabel} error={fieldError("repeat")}>
            <select value={repeat} onChange={(e) => setRepeat(e.target.value as RepeatRule)} className={inputClass}>
              {REPEAT_RULES.map((r) => (
                <option key={r} value={r} className="bg-surface-raised">
                  {t.activity.repeat[r]}
                </option>
              ))}
            </select>
          </Field>
          {repeat !== "none" && (
            <Field label={t.activity.repeatUntil} error={fieldError("repeatUntil")}>
              <input type="date" value={repeatUntil} onChange={(e) => setRepeatUntil(e.target.value)} className={inputClass} />
            </Field>
          )}
          <fieldset className="grid gap-2 sm:col-span-2">
            <legend className="mb-2 text-sm text-platinum">{t.activity.priority}</legend>
            <div className="flex flex-wrap gap-2">
              {PRIORITIES.map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-pressed={priority === p}
                  onClick={() => setPriority(p)}
                  className={cx(
                    "h-11 min-w-20 flex-1 rounded-full border px-3 text-sm transition-colors",
                    priority === p ? "border-silver bg-surface-raised text-white" : "border-hairline-strong text-text-soft hover:text-platinum",
                  )}
                >
                  {t.activity.priorities[p]}
                </button>
              ))}
            </div>
          </fieldset>
        </div>
      )}

      <p id={ids.status} role="status" aria-live="polite" className="px-1">
        {state.status === "success" && <span className="mt-2 block text-xs text-success">{t.tasks.added}</span>}
        {formError && <span className="mt-2 block text-xs text-danger">{formError}</span>}
      </p>
    </form>
  );
}

const inputClass =
  "h-11 w-full rounded-[var(--radius-sm)] border border-hairline-strong bg-bg px-3 text-[15px] text-platinum focus:border-silver focus:outline-none [color-scheme:dark]";

function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <label className="grid content-start gap-1.5 text-sm">
      <span className="text-xs text-text-soft">{label}</span>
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
