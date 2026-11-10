import { notFound } from "next/navigation";
import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { WorkspaceColor, WorkspaceIcon } from "@/lib/starters";
import { uuidSchema } from "@/lib/validation";
import { requireOnboardedViewer } from "./auth";

/**
 * Workspace data-access layer. All reads use the user-scoped client, so Postgres RLS
 * (app.is_member) decides visibility; the user id always comes from the verified session.
 * A workspace id from the URL is only a lookup key — never proof of access.
 */

export type Role = "viewer" | "editor" | "owner";

export interface WorkspaceSummary {
  id: string;
  name: string;
  description: string | null;
  starter: string;
  icon: WorkspaceIcon;
  color: WorkspaceColor;
  status: "active" | "archived";
  deletedAt: string | null;
  createdAt: string;
  openTasks: number;
}

export interface WorkspaceDetail extends WorkspaceSummary {
  role: Role;
  canWrite: boolean;
  lists: Array<{ id: string; name: string; position: number }>;
}

type Row = {
  id: string;
  name: string;
  description: string | null;
  starter: string;
  icon: string;
  color: string;
  status: "active" | "archived";
  deleted_at: string | null;
  created_at: string;
};

function toSummary(r: Row, openTasks = 0): WorkspaceSummary {
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    starter: r.starter,
    icon: r.icon as WorkspaceIcon,
    color: r.color as WorkspaceColor,
    status: r.status,
    deletedAt: r.deleted_at,
    createdAt: r.created_at,
    openTasks,
  };
}

const COLS = "id, name, description, starter, icon, color, status, deleted_at, created_at";

/** All workspaces the viewer can see, split into active / archived / recently deleted (own). */
export const listWorkspaces = cache(async () => {
  await requireOnboardedViewer();
  const supabase = await createSupabaseServerClient();
  const [{ data: rows, error }, { data: counts }] = await Promise.all([
    supabase.from("workspaces").select(COLS).order("created_at", { ascending: true }),
    supabase.from("activities").select("workspace_id").in("status", ["todo", "in_progress"]).not("workspace_id", "is", null),
  ]);
  if (error) throw new Error(`workspaces: ${error.code}`);
  const open = new Map<string, number>();
  for (const c of counts ?? []) if (c.workspace_id) open.set(c.workspace_id, (open.get(c.workspace_id) ?? 0) + 1);
  const all = (rows ?? []).map((r) => toSummary(r as Row, open.get(r.id) ?? 0));
  return {
    active: all.filter((w) => !w.deletedAt && w.status === "active"),
    archived: all.filter((w) => !w.deletedAt && w.status === "archived"),
    deleted: all.filter((w) => w.deletedAt),
  };
});

/**
 * One workspace the viewer is a member of (not in the bin). Unknown, foreign or deleted
 * ids all produce the same 404 — no information about other people's workspaces leaks.
 */
export const getWorkspace = cache(async (id: string): Promise<WorkspaceDetail> => {
  const viewer = await requireOnboardedViewer();
  if (!uuidSchema.safeParse(id).success) notFound();
  const supabase = await createSupabaseServerClient();
  const [{ data: ws }, { data: member }, { data: lists }] = await Promise.all([
    supabase.from("workspaces").select(COLS).eq("id", id).is("deleted_at", null).maybeSingle(),
    supabase.from("workspace_members").select("role").eq("workspace_id", id).eq("user_id", viewer.userId).maybeSingle(),
    supabase.from("workspace_lists").select("id, name, position").eq("workspace_id", id).order("position").order("created_at"),
  ]);
  if (!ws || !member) notFound();
  const role = member.role as Role;
  const summary = toSummary(ws as Row);
  return {
    ...summary,
    role,
    canWrite: role !== "viewer" && summary.status === "active",
    lists: lists ?? [],
  };
});

/** Workspaces the viewer can add tasks to right now (active, editor/owner), with their lists. */
export const getQuickAddTargets = cache(async () => {
  const viewer = await requireOnboardedViewer();
  const supabase = await createSupabaseServerClient();
  const [{ active }, { data: members }, { data: lists }] = await Promise.all([
    listWorkspaces(),
    supabase.from("workspace_members").select("workspace_id, role").eq("user_id", viewer.userId),
    supabase.from("workspace_lists").select("id, name, workspace_id, position").order("position").order("created_at"),
  ]);
  const writable = new Set((members ?? []).filter((m) => m.role !== "viewer").map((m) => m.workspace_id));
  return active
    .filter((w) => writable.has(w.id))
    .map((w) => ({
      id: w.id,
      name: w.name,
      color: w.color,
      lists: (lists ?? []).filter((l) => l.workspace_id === w.id).map((l) => ({ id: l.id, name: l.name })),
    }));
});
