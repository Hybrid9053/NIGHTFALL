import { notFound } from "next/navigation";
import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  isImportant,
  isOpen,
  occurrencesInRange,
  type ActivityStatus,
  type ActivityType,
  type Priority,
  type RepeatRule,
} from "@/lib/activities";
import { addDays, bucketOf, diffDays, nowInZone, toViewerZone, type IsoDate } from "@/lib/dates";
import type { WorkspaceColor } from "@/lib/starters";
import { uuidSchema } from "@/lib/validation";
import { requireOnboardedViewer } from "./auth";

/**
 * Activity data-access layer (M3). RLS decides visibility:
 *   personal activities → owner only; workspace activities → members (app.is_member).
 * My Day / Activities / Schedule aggregate only the viewer's own accessible data, and every
 * item carries its origin (workspace or "Personal").
 */

export interface ActivityItem {
  id: string;
  type: ActivityType;
  title: string;
  notes: string | null;
  /** Wall-clock values as stored, in `timeZone`. */
  date: IsoDate | null;
  startTime: string | null;
  endTime: string | null;
  timeZone: string;
  /** Same values shown in the VIEWER's timezone. */
  view: { date: IsoDate | null; start: string | null; end: string | null };
  remindAt: string | null;
  reminderState: "none" | "scheduled" | "delivered" | "dismissed";
  priority: Priority;
  status: ActivityStatus;
  completedAt: string | null;
  completedCount: number;
  lastCompletedAt: string | null;
  repeat: RepeatRule;
  repeatUntil: IsoDate | null;
  listId: string | null;
  workspace: { id: string; name: string; color: WorkspaceColor; archived: boolean } | null;
  canWrite: boolean;
}

const COLS =
  "id, type, title, notes, activity_date, start_time, end_time, time_zone, remind_at, reminder_state, priority, status, completed_at, completed_count, last_completed_at, repeat, repeat_until, list_id, workspace_id, owner_id, workspaces(id, name, color, status)";

type Row = {
  id: string;
  type: ActivityType;
  title: string;
  notes: string | null;
  activity_date: string | null;
  start_time: string | null;
  end_time: string | null;
  time_zone: string;
  remind_at: string | null;
  reminder_state: ActivityItem["reminderState"];
  priority: Priority;
  status: ActivityStatus;
  completed_at: string | null;
  completed_count: number;
  last_completed_at: string | null;
  repeat: RepeatRule;
  repeat_until: string | null;
  list_id: string | null;
  workspace_id: string | null;
  owner_id: string;
  workspaces: { id: string; name: string; color: string; status: string } | null;
};

type Supa = Awaited<ReturnType<typeof createSupabaseServerClient>>;

async function writableWorkspaces(supabase: Supa, userId: string) {
  const { data } = await supabase.from("workspace_members").select("workspace_id").eq("user_id", userId).neq("role", "viewer");
  return new Set((data ?? []).map((m) => m.workspace_id));
}

function toItem(r: Row, viewerId: string, viewerZone: string, writable: Set<string>): ActivityItem {
  const start = toViewerZone(r.activity_date, r.start_time, r.time_zone, viewerZone);
  const end = toViewerZone(r.activity_date, r.end_time, r.time_zone, viewerZone);
  const ws = r.workspaces;
  return {
    id: r.id,
    type: r.type,
    title: r.title,
    notes: r.notes,
    date: r.activity_date,
    startTime: r.start_time?.slice(0, 5) ?? null,
    endTime: r.end_time?.slice(0, 5) ?? null,
    timeZone: r.time_zone,
    view: { date: start.date, start: start.time, end: end.time },
    remindAt: r.remind_at,
    reminderState: r.reminder_state,
    priority: r.priority,
    status: r.status,
    completedAt: r.completed_at,
    completedCount: r.completed_count,
    lastCompletedAt: r.last_completed_at,
    repeat: r.repeat,
    repeatUntil: r.repeat_until,
    listId: r.list_id,
    workspace: ws ? { id: ws.id, name: ws.name, color: ws.color as WorkspaceColor, archived: ws.status === "archived" } : null,
    canWrite: ws ? writable.has(ws.id) && ws.status === "active" : r.owner_id === viewerId,
  };
}

const PRIORITY_ORDER: Record<Priority, number> = { urgent: 0, high: 1, normal: 2, low: 3 };
export function sortActivities(a: ActivityItem, b: ActivityItem) {
  return (
    (a.view.date ?? "9999").localeCompare(b.view.date ?? "9999") ||
    (a.view.start ?? "99").localeCompare(b.view.start ?? "99") ||
    PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] ||
    a.title.localeCompare(b.title)
  );
}

export type Scope = { workspaceId?: string; personalOnly?: boolean; types?: ActivityType[]; includeArchived?: boolean };

/** All accessible activities (open + closed in the last 14 days), in the viewer's timezone. */
export const loadActivities = cache(async (scopeKey: string) => {
  const scope = JSON.parse(scopeKey) as Scope;
  const viewer = await requireOnboardedViewer();
  const supabase = await createSupabaseServerClient();
  const zone = viewer.profile.timezone;
  const { date: today, hour } = nowInZone(zone);
  let q = supabase.from("activities").select(COLS).order("created_at", { ascending: true });
  if (scope.workspaceId) q = q.eq("workspace_id", scope.workspaceId);
  if (scope.personalOnly) q = q.is("workspace_id", null);
  if (scope.types?.length) q = q.in("type", scope.types);
  q = q.or(`status.in.(todo,in_progress),completed_at.gte.${addDays(today, -14)}T00:00:00Z,updated_at.gte.${addDays(today, -14)}T00:00:00Z`);
  const [{ data, error }, writable] = await Promise.all([q.limit(2000), writableWorkspaces(supabase, viewer.userId)]);
  if (error) throw new Error(`activities: ${error.code}`);
  const items = (data as unknown as Row[])
    .filter((r) => scope.includeArchived || r.workspaces?.status !== "archived")
    .map((r) => toItem(r, viewer.userId, zone, writable));
  return { today, hour, zone, items };
});

export function getActivities(scope: Scope = {}) {
  return loadActivities(JSON.stringify(scope));
}

export type Groups = { overdue: ActivityItem[]; today: ActivityItem[]; upcoming: ActivityItem[]; later: ActivityItem[]; noDate: ActivityItem[]; closed: ActivityItem[] };

export function groupByWhen(items: ActivityItem[], today: IsoDate): Groups {
  const g: Groups = { overdue: [], today: [], upcoming: [], later: [], noDate: [], closed: [] };
  for (const a of items) {
    if (!isOpen(a.status)) g.closed.push(a);
    else g[bucketOf(today, a.view.date)].push(a);
  }
  for (const k of ["overdue", "today", "upcoming", "later", "noDate"] as const) g[k].sort(sortActivities);
  g.closed.sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""));
  return g;
}

/** My Day: overdue, today (schedule first), important, coming up, done today, progress. */
export async function getMyDay(scope: Scope = {}) {
  const { today, hour, zone, items } = await getActivities(scope);
  const open = items.filter((a) => isOpen(a.status));
  const doneToday = items.filter(
    (a) =>
      (a.status === "done" && a.completedAt && nowInZone(zone, new Date(a.completedAt)).date === today) ||
      (a.repeat !== "none" && a.lastCompletedAt && nowInZone(zone, new Date(a.lastCompletedAt)).date === today),
  );
  const overdue = open.filter((a) => a.view.date && a.view.date < today).sort(sortActivities);
  const todayItems = open.filter((a) => a.view.date === today).sort(sortActivities);
  const upcomingAll = open.filter((a) => a.view.date && a.view.date > today && diffDays(today, a.view.date) <= 7);
  const important = open
    .filter((a) => isImportant(a.priority) && !overdue.includes(a) && !todayItems.includes(a))
    .filter((a) => !a.view.date || diffDays(today, a.view.date) <= 14)
    .sort(sortActivities);
  const upcoming = upcomingAll.filter((a) => !important.includes(a)).sort(sortActivities);
  // Undated open activities (newest first) so something added without a date never "disappears"
  const anytimeAll = open.filter((a) => !a.view.date && !important.includes(a));
  const anytime = anytimeAll.slice(-5).reverse();
  const total = doneToday.length + todayItems.length + overdue.length;
  return {
    today,
    hour,
    zone,
    overdue,
    dueToday: todayItems,
    important,
    upcoming,
    anytime,
    anytimeMore: Math.max(0, anytimeAll.length - anytime.length),
    doneToday,
    progress: { done: doneToday.length, total },
  };
}

/** Schedule between two dates (inclusive), repeating activities expanded, viewer timezone. */
export async function getSchedule(from: IsoDate, to: IsoDate, scope: Scope = {}) {
  const { today, zone, items } = await getActivities(scope);
  const days = new Map<IsoDate, Array<{ item: ActivityItem; occurrence: IsoDate }>>();
  for (const a of items) {
    if (!a.view.date) continue;
    if (a.status === "cancelled") continue;
    const dates = isOpen(a.status) ? occurrencesInRange(a.view.date, a.repeat, a.repeatUntil, from, to) : a.view.date >= from && a.view.date <= to ? [a.view.date] : [];
    for (const d of dates) {
      if (!days.has(d)) days.set(d, []);
      days.get(d)!.push({ item: a, occurrence: d });
    }
  }
  for (const list of days.values()) list.sort((x, y) => sortActivities(x.item, y.item));
  return { today, zone, days };
}

/** One activity the viewer can access, or 404 (same response for missing and foreign ids). */
export async function getActivity(id: string): Promise<ActivityItem> {
  const viewer = await requireOnboardedViewer();
  if (!uuidSchema.safeParse(id).success) notFound();
  const supabase = await createSupabaseServerClient();
  const [{ data }, writable] = await Promise.all([
    supabase.from("activities").select(COLS).eq("id", id).maybeSingle(),
    writableWorkspaces(supabase, viewer.userId),
  ]);
  if (!data) notFound();
  return toItem(data as unknown as Row, viewer.userId, viewer.profile.timezone, writable);
}

export interface ReminderItem {
  id: string;
  title: string;
  remindAt: string;
  workspace: { name: string; color: WorkspaceColor } | null;
}

/**
 * Reminder inbox. First claims due reminders (exactly once, in the database), then returns
 * every delivered-but-not-dismissed reminder of an open activity. `newIds` are the ones
 * that became due just now — only those trigger a pop-up.
 */
export async function getReminderInbox(): Promise<{ newIds: string[]; items: ReminderItem[] }> {
  await requireOnboardedViewer();
  const supabase = await createSupabaseServerClient();
  const { data: claimed, error: claimError } = await supabase.rpc("claim_due_reminders");
  if (claimError) console.error("[reminders] claim failed", { code: claimError.code });
  const { data } = await supabase
    .from("activities")
    .select("id, title, remind_at, workspaces(name, color)")
    .eq("reminder_state", "delivered")
    .in("status", ["todo", "in_progress"])
    .order("remind_at", { ascending: false })
    .limit(50);
  const items = ((data ?? []) as unknown as Array<{ id: string; title: string; remind_at: string; workspaces: { name: string; color: string } | null }>).map(
    (r) => ({
      id: r.id,
      title: r.title,
      remindAt: r.remind_at,
      workspace: r.workspaces ? { name: r.workspaces.name, color: r.workspaces.color as WorkspaceColor } : null,
    }),
  );
  return { newIds: ((claimed ?? []) as unknown as string[]).map(String), items };
}
