"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import type { ErrorKey } from "@/i18n/en";
import { zonedLocalToUtc } from "@/lib/dates";
import type { FormState } from "@/lib/form-state";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createTaskSchema, fieldErrors, formFields, safeNextLocal, updateTaskSchema, uuidSchema } from "@/lib/validation";
import { requireOnboardedViewer } from "@/server/auth";

/*
 * Task Server Actions. The workspace id in a form is a lookup key only: RLS (app.can_write)
 * rejects writes to workspaces the user is not an editor/owner of, or that are archived/deleted.
 * created_by is set by the database from the session (users cannot supply it).
 */

function writeErrorKey(code: string | undefined): ErrorKey {
  if (code === "42501") return "readOnly"; // RLS: not a writer, archived, or not a member
  if (code === "23503") return "notFound"; // e.g. a list from another workspace
  return "generic";
}

const TASK_FIELDS = ["workspaceId", "listId", "title", "dueDate", "dueTime", "remindAt", "priority"] as const;

/* ------------------------------------------------------------------ add -- */
export async function createTaskAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireOnboardedViewer();
  const raw = formFields(form, TASK_FIELDS);
  const parsed = createTaskSchema.safeParse({ ...raw, priority: raw.priority || "normal" });
  if (!parsed.success) return { status: "error", fields: fieldErrors(parsed.error), values: raw };
  const v = parsed.data;
  const remindAt = v.remindAt ? zonedLocalToUtc(v.remindAt, viewer.profile.timezone) : null;
  if (v.remindAt && !remindAt) return { status: "error", fields: { remindAt: "reminderInvalid" }, values: raw };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("tasks").insert({
    workspace_id: v.workspaceId,
    list_id: v.listId,
    title: v.title,
    due_date: v.dueDate,
    due_time: v.dueTime,
    remind_at: remindAt,
    priority: v.priority,
  });
  if (error) {
    console.error("[task] create failed", { code: error.code });
    return { status: "error", error: writeErrorKey(error.code), values: raw };
  }
  refresh();
  // keep the chosen workspace/list so adding several tasks in a row is quick
  return { status: "success", values: { workspaceId: v.workspaceId, listId: v.listId ?? "" } };
}

/* -------------------------------------------------------- done / not done -- */
export async function toggleTaskAction(form: FormData) {
  await requireOnboardedViewer();
  const id = String(form.get("id") ?? "");
  const done = form.get("done") === "1";
  if (!uuidSchema.safeParse(id).success) return;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("tasks").update({ status: done ? "done" : "todo" }).eq("id", id);
  if (error) console.error("[task] toggle failed", { code: error.code });
  refresh();
}

/* ----------------------------------------------------------------- edit -- */
export async function updateTaskAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireOnboardedViewer();
  const raw = formFields(form, [...TASK_FIELDS, "id", "notes"]);
  const parsed = updateTaskSchema.safeParse(raw);
  if (!parsed.success) return { status: "error", fields: fieldErrors(parsed.error), values: raw };
  const v = parsed.data;
  const remindAt = v.remindAt ? zonedLocalToUtc(v.remindAt, viewer.profile.timezone) : null;
  if (v.remindAt && !remindAt) return { status: "error", fields: { remindAt: "reminderInvalid" }, values: raw };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("tasks")
    .update({
      workspace_id: v.workspaceId, // moving between workspaces requires write access to both (RLS using + with check)
      list_id: v.listId,
      title: v.title,
      notes: v.notes || null,
      due_date: v.dueDate,
      due_time: v.dueTime,
      remind_at: remindAt,
      priority: v.priority,
    })
    .eq("id", v.id)
    .select("id");
  if (error || !data?.length) {
    if (error) console.error("[task] update failed", { code: error.code });
    return { status: "error", error: error ? writeErrorKey(error.code) : "readOnly", values: raw };
  }
  refresh();
  return { status: "success", values: raw };
}

/* --------------------------------------------------------------- delete -- */
export async function deleteTaskAction(form: FormData) {
  await requireOnboardedViewer();
  const id = String(form.get("id") ?? "");
  const back = safeNextLocal(String(form.get("back") ?? ""));
  if (uuidSchema.safeParse(id).success) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("tasks").delete().eq("id", id);
    if (error) console.error("[task] delete failed", { code: error.code });
  }
  redirect(`${back}${back.includes("?") ? "&" : "?"}notice=task-deleted`);
}
