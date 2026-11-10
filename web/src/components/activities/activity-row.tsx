"use client";

import Link from "next/link";
import { useOptimistic, useTransition } from "react";
import { Icon } from "@/components/ui/icon";
import { cx } from "@/components/ui/primitives";
import { WorkspaceTag } from "@/components/workspaces/workspace-badge";
import type { Dictionary } from "@/i18n";
import { format } from "@/i18n";
import { isOpen, TYPE_ICON } from "@/lib/activities";
import { dueLabel, timeRange, type IsoDate } from "@/lib/dates";
import { completeActivityAction, setActivityStatusAction } from "@/server/actions/activities";
import type { ActivityItem } from "@/server/activities";

const toneClass = { overdue: "text-danger", today: "text-white", soon: "text-platinum", later: "text-text-soft", none: "text-text-soft" } as const;

export type RowT = Pick<Dictionary, "tasks" | "due" | "activity">;

/**
 * One activity: a large tick target, the title (opens the detail view), and plain details —
 * what it is, when, where it comes from (workspace or Personal), priority, repeat, reminder.
 */
export function ActivityRow({
  item,
  t,
  locale,
  today,
  back,
  showOrigin = true,
  showDate = true,
}: {
  item: ActivityItem;
  t: RowT;
  locale: string;
  today: IsoDate;
  back: string;
  showOrigin?: boolean;
  showDate?: boolean;
}) {
  const [optimisticOpen, setOptimisticOpen] = useOptimistic(isOpen(item.status));
  const [, startTransition] = useTransition();
  const open = optimisticOpen;
  const done = item.status === "done" || !open;
  const cancelled = item.status === "cancelled";
  const when = item.type === "event" && item.view.start ? timeRange(item.view.start, item.view.end) : null;
  // Today's items: the section already says "Today", so show only the time (if any)
  const isToday = item.view.date === today;
  const label = showDate && !isToday ? dueLabel(t, locale, today, item.view.date, item.type === "event" ? null : item.view.start) : null;
  const todayTime = isToday && item.type !== "event" && item.view.start ? item.view.start : null;

  function toggle() {
    const fd = new FormData();
    fd.set("id", item.id);
    startTransition(async () => {
      if (open) {
        // repeating activities move to their next date: they stay open
        if (item.repeat === "none") setOptimisticOpen(false);
        await completeActivityAction(fd);
      } else {
        setOptimisticOpen(true);
        fd.set("status", "todo");
        await setActivityStatusAction(fd);
      }
    });
  }

  return (
    <li className="group flex items-start gap-3 rounded-[var(--radius-sm)] px-2 py-2.5 hover:bg-surface">
      <button
        type="button"
        onClick={toggle}
        disabled={!item.canWrite}
        role="checkbox"
        aria-checked={!open}
        aria-label={format(open ? t.tasks.markDone : t.tasks.markTodo, { title: item.title })}
        className="-m-1.5 mt-0.5 grid size-11 shrink-0 place-items-center rounded-full disabled:cursor-not-allowed disabled:opacity-50 sm:-m-0.5 sm:size-9"
      >
        <span
          aria-hidden="true"
          className={cx(
            "grid size-6 place-items-center rounded-full border transition-colors",
            !open ? (cancelled ? "border-hairline-strong text-text-soft" : "border-success bg-success/15 text-success") : item.priority === "urgent" || item.priority === "high" ? "border-danger/70" : "border-hairline-strong group-hover:border-silver",
          )}
        >
          {!open && <Icon name={cancelled ? "close" : "check"} size={14} />}
        </span>
      </button>

      <div className="min-w-0 flex-1">
        <Link
          href={`/activities/${item.id}?back=${encodeURIComponent(back)}`}
          className={cx("block break-words text-[15px] leading-snug underline-offset-4 hover:underline", done ? "text-text-soft line-through" : "text-white")}
        >
          {item.title}
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span className="inline-flex items-center gap-1 text-text-soft">
            <Icon name={TYPE_ICON[item.type]} size={12} />
            {t.activity.types[item.type]}
          </span>
          {when && open && <span className="text-white">{when}</span>}
          {todayTime && open && <span className="text-white">{todayTime}</span>}
          {label && open && (
            <span className={cx("inline-flex items-center gap-1", toneClass[label.tone])}>
              <Icon name="calendar" size={12} />
              {label.text}
            </span>
          )}
          {item.status === "in_progress" && <span className="rounded-full border border-silver/40 px-2 py-0.5 text-platinum">{t.activity.statuses.in_progress}</span>}
          {cancelled && <span className="text-text-soft">{t.activity.statuses.cancelled}</span>}
          {(item.priority === "high" || item.priority === "urgent") && open && (
            <span className="inline-flex items-center gap-1 text-danger">
              <Icon name="flag" size={12} />
              {t.activity.priorities[item.priority]}
            </span>
          )}
          {item.repeat !== "none" && (
            <span className="inline-flex items-center gap-1 text-text-soft" title={t.activity.repeat[item.repeat]}>
              <Icon name="undo" size={12} />
              <span className="sr-only sm:not-sr-only">{t.activity.repeat[item.repeat]}</span>
            </span>
          )}
          {item.remindAt && open && item.type !== "reminder" && (
            <span className="inline-flex items-center text-text-soft" title={t.tasks.reminder}>
              <Icon name="bell" size={12} />
              <span className="sr-only">{t.tasks.reminder}</span>
            </span>
          )}
          {showOrigin &&
            (item.workspace ? (
              <WorkspaceTag name={item.workspace.name} color={item.workspace.color} />
            ) : (
              <span className="inline-flex items-center gap-1.5 text-text-soft">
                <Icon name="user" size={12} />
                {t.activity.personalTag}
              </span>
            ))}
        </div>
      </div>
    </li>
  );
}
