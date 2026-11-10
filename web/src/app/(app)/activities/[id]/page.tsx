import type { Metadata } from "next";
import Link from "next/link";
import { ActivityEditForm } from "@/components/activities/activity-edit-form";
import { FormAlert } from "@/components/forms/fields";
import { Icon } from "@/components/ui/icon";
import { WorkspaceTag } from "@/components/workspaces/workspace-badge";
import { format } from "@/i18n";
import { TYPE_ICON } from "@/lib/activities";
import { dueLabel, timeRange, utcToZonedLocal } from "@/lib/dates";
import { safeNextLocal } from "@/lib/validation";
import { getActivity } from "@/server/activities";
import { getRequestI18n, requireOnboardedViewer } from "@/server/auth";
import { getQuickAddTargets } from "@/server/workspaces";

export const metadata: Metadata = { title: "Activity" };

/** Detail view: what it is, when, where it comes from (link to the workspace), reminder state, edit. */
export default async function ActivityPage({ params, searchParams }: PageProps<"/activities/[id]">) {
  const viewer = await requireOnboardedViewer();
  const { id } = await params;
  const sp = await searchParams;
  const back = safeNextLocal(typeof sp.back === "string" ? sp.back : "/activities", "/activities");
  const [{ locale, t }, item, targets] = await Promise.all([getRequestI18n(), getActivity(id), getQuickAddTargets()]);
  const zone = viewer.profile.timezone;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(new Date());
  const when = item.view.date ? dueLabel(t, locale, today, item.view.date, null)?.text : null;
  const times = timeRange(item.view.start, item.type === "event" ? item.view.end : null);
  const reminderLocal = item.remindAt ? utcToZonedLocal(item.remindAt, zone).replace("T", " ") : null;
  const reminderState =
    item.reminderState === "scheduled"
      ? format(t.reminders.stateScheduled, { when: reminderLocal ?? "" })
      : item.reminderState === "delivered"
        ? format(t.reminders.stateDelivered, { when: reminderLocal ?? "" })
        : item.reminderState === "dismissed"
          ? t.reminders.stateDismissed
          : null;
  const editTargets = targets.some((w) => w.id === item.workspace?.id) || !item.workspace ? targets : [...targets, { id: item.workspace.id, name: item.workspace.name, color: item.workspace.color, lists: [] }];

  return (
    <div className="mx-auto max-w-2xl">
      <Link href={back} className="mb-6 inline-flex min-h-11 items-center gap-2 text-sm text-text-soft hover:text-white">
        <Icon name="arrowLeft" size={16} />
        {t.tasks.back}
      </Link>

      <p className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-text-soft">
        <Icon name={TYPE_ICON[item.type]} size={14} />
        {t.activity.types[item.type]} · {t.activity.statuses[item.status]}
      </p>
      <h1 className="mt-2 break-words text-3xl font-light tracking-tight text-white">{item.title}</h1>

      <dl className="mb-8 mt-4 grid gap-2 text-sm">
        {(when || times) && (
          <div className="flex items-center gap-2 text-platinum">
            <Icon name="calendar" size={15} className="text-text-soft" />
            <dt className="sr-only">{t.activity.date}</dt>
            <dd>{[when, times].filter(Boolean).join(", ")}</dd>
          </div>
        )}
        {item.repeat !== "none" && (
          <div className="flex items-center gap-2 text-platinum">
            <Icon name="undo" size={15} className="text-text-soft" />
            <dt className="sr-only">{t.activity.repeats}</dt>
            <dd>
              {t.activity.repeat[item.repeat]}
              {item.completedCount > 0 && <span className="text-text-soft"> · {format(t.activity.completedTimes, { n: String(item.completedCount) })}</span>}
            </dd>
          </div>
        )}
        {reminderState && (
          <div className="flex items-center gap-2 text-platinum">
            <Icon name="bell" size={15} className="text-text-soft" />
            <dt className="sr-only">{t.reminders.title}</dt>
            <dd>{reminderState}</dd>
          </div>
        )}
        <div className="flex items-center gap-2">
          <dt className="sr-only">{t.activity.where}</dt>
          <dd>
            {item.workspace ? (
              <Link href={`/w/${item.workspace.id}`} className="inline-flex min-h-9 items-center gap-2 hover:underline" aria-label={format(t.activity.openWorkspace, { name: item.workspace.name })}>
                <WorkspaceTag name={item.workspace.name} color={item.workspace.color} className="text-sm" />
                <Icon name="chevron" size={14} className="-rotate-90 text-text-soft" />
              </Link>
            ) : (
              <span className="inline-flex items-center gap-2 text-text-soft">
                <Icon name="user" size={15} />
                {t.activity.personalTag}
              </span>
            )}
          </dd>
        </div>
        {item.timeZone !== zone && item.startTime && <p className="text-xs text-text-soft">{format(t.activity.timezoneNote, { tz: item.timeZone })}</p>}
      </dl>

      {!item.canWrite && (
        <div className="mb-6">
          <FormAlert tone="info">{t.errors.readOnly}</FormAlert>
        </div>
      )}

      <ActivityEditForm
        t={t}
        back={back}
        readOnly={!item.canWrite}
        targets={editTargets}
        item={{
          id: item.id,
          type: item.type,
          title: item.title,
          notes: item.notes ?? "",
          workspaceId: item.workspace?.id ?? "",
          listId: item.listId ?? "",
          date: item.date ?? "",
          startTime: item.startTime ?? "",
          endTime: item.endTime ?? "",
          remindAt: item.remindAt && item.type !== "reminder" ? utcToZonedLocal(item.remindAt, item.timeZone) : "",
          priority: item.priority,
          status: item.status,
          repeat: item.repeat,
          repeatUntil: item.repeatUntil ?? "",
        }}
      />
    </div>
  );
}
