"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import type { ErrorKey } from "@/i18n/en";
import type { FormState } from "@/lib/form-state";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { cleanText, createWorkspaceSchema, fieldErrors, formFields, listNameSchema, updateWorkspaceSchema, uuidSchema } from "@/lib/validation";
import { requireOnboardedViewer } from "@/server/auth";

/*
 * Workspace Server Actions. Identity from the verified session only; every write goes
 * through the user-scoped client so Postgres RLS (owner / can_write) is the final authority.
 */

function dbErrorKey(code: string | undefined): ErrorKey {
  if (code === "54000") return "workspaceLimit";
  if (code === "42501") return "notFound"; // no access looks the same as not found
  return "generic";
}

/* -------------------------------------------------------------- create -- */
export async function createWorkspaceAction(_prev: FormState, form: FormData): Promise<FormState> {
  await requireOnboardedViewer();
  const raw = formFields(form, ["name", "description", "starter", "icon", "color"]);
  const lists = form.getAll("lists").filter((v): v is string => typeof v === "string" && cleanText(v) !== "");
  const parsed = createWorkspaceSchema.safeParse({ ...raw, lists });
  if (!parsed.success) return { status: "error", fields: fieldErrors(parsed.error), values: raw };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("create_workspace", {
    p_name: parsed.data.name,
    p_description: parsed.data.description,
    p_starter: parsed.data.starter,
    p_icon: parsed.data.icon,
    p_color: parsed.data.color,
    p_lists: parsed.data.lists,
  });
  if (error || !data) {
    console.error("[workspace] create failed", { code: error?.code });
    return { status: "error", error: dbErrorKey(error?.code), values: raw };
  }
  redirect(`/w/${data}?created=1`);
}

/* ---------------------------------------------------- rename / describe -- */
export async function updateWorkspaceAction(_prev: FormState, form: FormData): Promise<FormState> {
  await requireOnboardedViewer();
  const raw = formFields(form, ["id", "name", "description", "color"]);
  const parsed = updateWorkspaceSchema.safeParse(raw);
  if (!parsed.success) return { status: "error", fields: fieldErrors(parsed.error), values: raw };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("workspaces")
    .update({ name: parsed.data.name, description: parsed.data.description || null, color: parsed.data.color })
    .eq("id", parsed.data.id)
    .is("deleted_at", null)
    .select("id");
  if (error || !data?.length) return { status: "error", error: error ? dbErrorKey(error.code) : "notFound", values: raw };
  refresh();
  return { status: "success", values: { ...raw, name: parsed.data.name } };
}

/* ------------------------------------------ archive / bin / restore / purge -- */
async function setState(id: string, patch: Record<string, unknown>, filter: "live" | "binned") {
  await requireOnboardedViewer();
  if (!uuidSchema.safeParse(id).success) return false;
  const supabase = await createSupabaseServerClient();
  let q = supabase.from("workspaces").update(patch).eq("id", id);
  q = filter === "live" ? q.is("deleted_at", null) : q.not("deleted_at", "is", null);
  const { data, error } = await q.select("id");
  if (error) console.error("[workspace] state change failed", { code: error.code });
  return Boolean(data?.length);
}

export async function archiveWorkspaceAction(form: FormData) {
  const id = String(form.get("id") ?? "");
  await setState(id, { status: "archived" }, "live");
  redirect("/workspaces?notice=archived");
}

export async function unarchiveWorkspaceAction(form: FormData) {
  const id = String(form.get("id") ?? "");
  const ok = await setState(id, { status: "active" }, "live");
  redirect(ok ? `/w/${id}` : "/workspaces");
}

export async function moveWorkspaceToBinAction(form: FormData) {
  const id = String(form.get("id") ?? "");
  await setState(id, { deleted_at: new Date().toISOString() }, "live");
  redirect("/workspaces?notice=binned");
}

export async function restoreWorkspaceAction(form: FormData) {
  const id = String(form.get("id") ?? "");
  const ok = await setState(id, { deleted_at: null }, "binned");
  redirect(ok ? `/w/${id}?restored=1` : "/workspaces");
}

/** Permanent delete: only from the bin, only by the owner, and the typed name must match. */
export async function deleteWorkspaceForeverAction(_prev: FormState, form: FormData): Promise<FormState> {
  await requireOnboardedViewer();
  const { id, confirmName } = formFields(form, ["id", "confirmName"]);
  if (!uuidSchema.safeParse(id).success) return { status: "error", error: "notFound" };
  const supabase = await createSupabaseServerClient();
  const { data: ws } = await supabase.from("workspaces").select("name").eq("id", id).not("deleted_at", "is", null).maybeSingle();
  if (!ws) return { status: "error", error: "notFound" };
  if (cleanText(confirmName) !== ws.name) return { status: "error", fields: { confirmName: "confirmName" } };
  const { data, error } = await supabase.from("workspaces").delete().eq("id", id).not("deleted_at", "is", null).select("id");
  if (error || !data?.length) return { status: "error", error: "generic" };
  redirect("/workspaces?notice=deleted");
}

/* ------------------------------------------------------------------ lists -- */
export async function addListAction(_prev: FormState, form: FormData): Promise<FormState> {
  await requireOnboardedViewer();
  const { workspaceId, name } = formFields(form, ["workspaceId", "name"]);
  const parsedName = listNameSchema.safeParse(name);
  if (!uuidSchema.safeParse(workspaceId).success) return { status: "error", error: "notFound" };
  if (!parsedName.success) return { status: "error", fields: fieldErrors(parsedName.error), values: { name } };
  const supabase = await createSupabaseServerClient();
  const { count } = await supabase.from("workspace_lists").select("id", { count: "exact", head: true }).eq("workspace_id", workspaceId);
  const { error } = await supabase.from("workspace_lists").insert({ workspace_id: workspaceId, name: parsedName.data, position: count ?? 0 });
  if (error) {
    const key: ErrorKey = error.code === "54000" ? "listLimit" : error.code === "42501" ? "readOnly" : "generic";
    return { status: "error", error: key, values: { name } };
  }
  refresh();
  return { status: "success" };
}

export async function renameListAction(_prev: FormState, form: FormData): Promise<FormState> {
  await requireOnboardedViewer();
  const { id, name } = formFields(form, ["id", "name"]);
  const parsedName = listNameSchema.safeParse(name);
  if (!uuidSchema.safeParse(id).success) return { status: "error", error: "notFound" };
  if (!parsedName.success) return { status: "error", fields: fieldErrors(parsedName.error), values: { name } };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("workspace_lists").update({ name: parsedName.data }).eq("id", id).select("id");
  if (error || !data?.length) return { status: "error", error: error ? "generic" : "readOnly", values: { name } };
  refresh();
  return { status: "success" };
}

export async function removeListAction(form: FormData) {
  await requireOnboardedViewer();
  const id = String(form.get("id") ?? "");
  if (!uuidSchema.safeParse(id).success) return;
  const supabase = await createSupabaseServerClient();
  // Tasks in the list stay in the workspace (list_id is set to null by the foreign key).
  const { error } = await supabase.from("workspace_lists").delete().eq("id", id);
  if (error) console.error("[list] remove failed", { code: error.code });
  refresh();
}
