import { notFound } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { addDays, bucketOf, nowInZone, type Bucket, type IsoDate } from "@/lib/dates";
import type { WorkspaceColor } from "@/lib/starters";
import { uuidSchema } from "@/lib/validation";
import { requireOnboardedViewer } from "./auth";

/**
 * Task data-access layer. RLS (app.is_member) limits every query to workspaces the user
 * belongs to. My Day / Tasks aggregate ONLY the user's own accessible data, and each item
 * carries its workspace label (D-018).
 */

export interface TaskItem {
  id: string;
  title: string;
  notes: string | null;
  dueDate: IsoDate | null;
  dueTime: string | null;
  remindAt: string | null;
  priority: "low" | "normal" | "high";
  status: "todo" | "done";
  completedAt: string | null;
  listId: string | null;
  workspace: { id: string; name: string; color: WorkspaceColor; canWrite: boolean };
}

const TASK_COLS =
  "id, title, notes, due_date, due_time, remind_at, priority, status, completed_at, list_id, workspace_id, workspaces!inner(id, name, color, status, deleted_at)";

type Row = {
  id: string;
  title: string;
  notes: string | null;
  due_date: string | null;
  due_time: string | null;
  remind_at: string | null;
  priority: TaskItem["priority"];
  status: TaskItem["status"];
  completed_at: string | null;
  list_id: string | null;
  workspace_id: string;
  workspaces: { id: string; name: string; color: string; status: string; deleted_at: string | null };
};

function toItem(r: Row, writable: Set<string>): TaskItem {
  return {
    id: r.id,
    title: r.title,
    notes: r.notes,
    dueDate: r.due_date,
    dueTime: r.due_time,
    remindAt: r.remind_at,
    priority: r.priority,
    status: r.status,
    completedAt: r.completed_at,
    listId: r.list_id,
    workspace: {
      id: r.workspaces.id,
      name: r.workspaces.name,
      color: r.workspaces.color as WorkspaceColor,
      canWrite: writable.has(r.workspace_id) && r.workspaces.status === "active",
    },
  };
}

/** Workspaces where the viewer may write (editor/owner). */
async function writableWorkspaces(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>, userId: string) {
  const { data } = await supabase.from("workspace_members").select("workspace_id, role").eq("user_id", userId).neq("role", "viewer");
  return new Set((data ?? []).map((m) => m.workspace_id));
}

function sortTasks(a: TaskItem, b: TaskItem) {
  const pr = { high: 0, normal: 1, low: 2 };
  return (
    (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999") ||
    (a.dueTime ?? "99").localeCompare(b.dueTime ?? "99") ||
    pr[a.priority] - pr[b.priority] ||
    a.title.localeCompare(b.title)
  );
}

export type Grouped = Record<Bucket, TaskItem[]> & { done: TaskItem[] };

function group(items: TaskItem[], today: IsoDate): Grouped {
  const g: Grouped = { overdue: [], today: [], upcoming: [], later: [], noDate: [], done: [] };
  for (const t of items) {
    if (t.status === "done") g.done.push(t);
    else g[bucketOf(today, t.dueDate)].push(t);
  }
  for (const k of Object.keys(g) as Array<keyof Grouped>) g[k].sort(sortTasks);
  g.done.sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""));
  return g;
}

/** Tasks across all active workspaces of the user (optionally one workspace), grouped. */
export async function getTasks(opts: { workspaceId?: string; includeArchived?: boolean } = {}) {
  const viewer = await requireOnboardedViewer();
  const supabase = await createSupabaseServerClient();
  const { date: today, hour } = nowInZone(viewer.profile.timezone);
  let q = supabase.from("tasks").select(TASK_COLS).is("workspaces.deleted_at", null);
  if (!opts.includeArchived) q = q.eq("workspaces.status", "active");
  if (opts.workspaceId) q = q.eq("workspace_id", opts.workspaceId);
  // Done tasks: only the last 14 days, to keep lists light.
  q = q.or(`status.eq.todo,completed_at.gte.${addDays(today, -14)}T00:00:00Z`);
  const [{ data, error }, writable] = await Promise.all([q.limit(1000), writableWorkspaces(supabase, viewer.userId)]);
  if (error) throw new Error(`tasks: ${error.code}`);
  const items = (data as unknown as Row[]).map((r) => toItem(r, writable));
  return { today, hour, groups: group(items, today), items };
}

/** My Day: overdue, today, next 7 days, and what was finished today (in the user's timezone). */
export async function getMyDay(workspaceId?: string) {
  const viewer = await requireOnboardedViewer();
  const { today, hour, groups } = await getTasks({ workspaceId });
  const doneToday = groups.done.filter((t) => t.completedAt && nowInZone(viewer.profile.timezone, new Date(t.completedAt)).date === today);
  // Progress in plain terms: what you finished today, out of finished + still due today + overdue.
  const total = doneToday.length + groups.today.length + groups.overdue.length;
  return {
    today,
    hour,
    overdue: groups.overdue,
    dueToday: groups.today,
    upcoming: groups.upcoming,
    doneToday,
    progress: { done: doneToday.length, total },
  };
}

/** A single task the viewer can access, or 404. */
export async function getTask(id: string): Promise<TaskItem> {
  const viewer = await requireOnboardedViewer();
  if (!uuidSchema.safeParse(id).success) notFound();
  const supabase = await createSupabaseServerClient();
  const [{ data }, writable] = await Promise.all([
    supabase.from("tasks").select(TASK_COLS).eq("id", id).is("workspaces.deleted_at", null).maybeSingle(),
    writableWorkspaces(supabase, viewer.userId),
  ]);
  if (!data) notFound();
  return toItem(data as unknown as Row, writable);
}
