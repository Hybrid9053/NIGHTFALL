"use client";

import Link from "next/link";
import { useOptimistic, useTransition } from "react";
import { Icon } from "@/components/ui/icon";
import { cx } from "@/components/ui/primitives";
import { WorkspaceTag } from "@/components/workspaces/workspace-badge";
import type { Dictionary } from "@/i18n";
import { format } from "@/i18n";
import { dueLabel, type IsoDate } from "@/lib/dates";
import { toggleTaskAction } from "@/server/actions/tasks";
import type { TaskItem } from "@/server/tasks";

const toneClass = {
  overdue: "text-danger",
  today: "text-white",
  soon: "text-platinum",
  later: "text-text-soft",
  none: "text-text-soft",
} as const;

/** One task: a big tick target, the title (opens edit), and plain-language details. */
export function TaskRow({
  task,
  t,
  locale,
  today,
  showWorkspace = true,
  back,
}: {
  task: TaskItem;
  t: Pick<Dictionary, "tasks" | "due">;
  locale: string;
  today: IsoDate;
  showWorkspace?: boolean;
  back: string;
}) {
  const [optimisticDone, setOptimisticDone] = useOptimistic(task.status === "done");
  const [, startTransition] = useTransition();
  const label = dueLabel(t, locale, today, task.dueDate, task.dueTime);
  const done = optimisticDone;

  function toggle() {
    const next = !done;
    const fd = new FormData();
    fd.set("id", task.id);
    fd.set("done", next ? "1" : "0");
    startTransition(async () => {
      setOptimisticDone(next);
      await toggleTaskAction(fd);
    });
  }

  return (
    <li className="group flex items-start gap-3 rounded-[var(--radius-sm)] px-2 py-2.5 hover:bg-surface">
      <button
        type="button"
        onClick={toggle}
        disabled={!task.workspace.canWrite}
        role="checkbox"
        aria-checked={done}
        aria-label={format(done ? t.tasks.markTodo : t.tasks.markDone, { title: task.title })}
        className={cx(
          "mt-0.5 grid size-11 shrink-0 place-items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:size-9",
          "-m-1.5 sm:-m-0.5",
        )}
      >
        <span
          aria-hidden="true"
          className={cx(
            "grid size-6 place-items-center rounded-full border transition-colors",
            done ? "border-success bg-success/15 text-success" : task.priority === "high" ? "border-danger/70" : "border-hairline-strong group-hover:border-silver",
          )}
        >
          {done && <Icon name="check" size={14} />}
        </span>
      </button>

      <div className="min-w-0 flex-1">
        <Link
          href={`/tasks/${task.id}?back=${encodeURIComponent(back)}`}
          className={cx(
            "block break-words text-[15px] leading-snug underline-offset-4 hover:underline",
            done ? "text-text-soft line-through" : "text-white",
          )}
        >
          {task.title}
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          {label && !done && (
            <span className={cx("inline-flex items-center gap-1", toneClass[label.tone])}>
              <Icon name="calendar" size={12} />
              {label.text}
            </span>
          )}
          {task.priority === "high" && !done && (
            <span className="inline-flex items-center gap-1 text-danger">
              <Icon name="flag" size={12} />
              {t.tasks.highPriority}
            </span>
          )}
          {task.remindAt && !done && (
            <span className="inline-flex items-center gap-1 text-text-soft" title={t.tasks.reminderNote}>
              <Icon name="bell" size={12} />
              <span className="sr-only">{t.tasks.reminder}</span>
            </span>
          )}
          {showWorkspace && <WorkspaceTag name={task.workspace.name} color={task.workspace.color} />}
        </div>
      </div>
    </li>
  );
}
