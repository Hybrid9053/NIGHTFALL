"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import type { ErrorKey } from "@/i18n/en";
import { ACTIVITY_STATUSES } from "@/lib/activities";
import { zonedLocalToUtc } from "@/lib/dates";
import type { FormState } from "@/lib/form-state";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createActivitySchema, fieldErrors, formFields, safeNextLocal, updateActivitySchema, uuidSchema } from "@/lib/validation";
import { getReminderInbox, type ReminderItem } from "@/server/activities";
import { requireOnboardedViewer } from "@/server/auth";

/*
 * Activity Server Actions (M3). Identity from the verified session only. A workspace id in a
 * form is a lookup key; RLS decides (personal = owner only, workspace = can_write). owner_id
 * and time bookkeeping are set by the database.
 */

function writeErrorKey(code: string | undefined): ErrorKey {
  if (code === "42501") return "readOnly";
  if (code === "23503") return "notFound";
  if (code === "23514") return "dateInvalid";
  return "generic";
}

const FIELDS = ["type", "workspaceId", "listId", "title", "date", "startTime", "endTime", "remindAt", "priority", "repeat", "repeatUntil"] as const;

/** Reminder instant: a "reminder" fires at its own date+time; other types use the optional field. */
function reminderInstant(
  v: { type: string; date: string | null; startTime: string | null; remindAt: string | null },
  zone: string,
): { value: string | null; ok: boolean } {
  const local = v.type === "reminder" && v.date && v.startTime ? `${v.date}T${v.startTime}` : v.remindAt;
  if (!local) return { value: null, ok: true };
  const utc = zonedLocalToUtc(local, zone);
  return { value: utc, ok: utc !== null };
}

/* ------------------------------------------------------------------ add -- */
export async function createActivityAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireOnboardedViewer();
  const raw = formFields(form, FIELDS);
  const parsed = createActivitySchema.safeParse({ ...raw, type: raw.type || "task", priority: raw.priority || "normal", repeat: raw.repeat || "none" });
  if (!parsed.success) return { status: "error", fields: fieldErrors(parsed.error), values: raw };
  const v = parsed.data;
  const zone = viewer.profile.timezone;
  const remind = reminderInstant(v, zone);
  if (!remind.ok) return { status: "error", fields: { remindAt: "reminderInvalid" }, values: raw };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("activities").insert({
    type: v.type,
    workspace_id: v.workspaceId,
    list_id: v.listId,
    title: v.title,
    activity_date: v.date,
    start_time: v.startTime,
    end_time: v.endTime,
    time_zone: zone,
    remind_at: remind.value,
    priority: v.priority,
    repeat: v.repeat,
    repeat_until: v.repeatUntil,
  });
  if (error) {
    console.error("[activity] create failed", { code: error.code });
    return { status: "error", error: writeErrorKey(error.code), values: raw };
  }
  refresh();
  // keep type/workspace/list so adding several in a row is quick
  return { status: "success", values: { type: v.type, workspaceId: v.workspaceId ?? "", listId: v.listId ?? "" } };
}

/* ----------------------------------------------------------------- edit -- */
export async function updateActivityAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireOnboardedViewer();
  const raw = formFields(form, [...FIELDS, "id", "notes", "status"]);
  const parsed = updateActivitySchema.safeParse(raw);
  if (!parsed.success) return { status: "error", fields: fieldErrors(parsed.error), values: raw };
  const v = parsed.data;
  const supabase = await createSupabaseServerClient();
  // Keep the activity's own timezone for its wall-clock times.
  const { data: current } = await supabase.from("activities").select("time_zone").eq("id", v.id).maybeSingle();
  if (!current) return { status: "error", error: "notFound", values: raw };
  const remind = reminderInstant(v, current.time_zone ?? viewer.profile.timezone);
  if (!remind.ok) return { status: "error", fields: { remindAt: "reminderInvalid" }, values: raw };

  const { data, error } = await supabase
    .from("activities")
    .update({
      type: v.type,
      workspace_id: v.workspaceId,
      list_id: v.listId,
      title: v.title,
      notes: v.notes || null,
      activity_date: v.date,
      start_time: v.startTime,
      end_time: v.endTime,
      remind_at: remind.value,
      priority: v.priority,
      status: v.status,
      repeat: v.repeat,
      repeat_until: v.repeatUntil,
    })
    .eq("id", v.id)
    .select("id");
  if (error || !data?.length) {
    if (error) console.error("[activity] update failed", { code: error.code });
    return { status: "error", error: error ? writeErrorKey(error.code) : "readOnly", values: raw };
  }
  refresh();
  return { status: "success", values: raw };
}

/* --------------------------------------------- complete / reopen / cancel -- */
/** Complete (repeating activities move to their next date) — done atomically in the database. */
export async function completeActivityAction(form: FormData) {
  await requireOnboardedViewer();
  const id = String(form.get("id") ?? "");
  if (!uuidSchema.safeParse(id).success) return;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("complete_activity", { p_id: id });
  if (error) console.error("[activity] complete failed", { code: error.code });
  refresh();
}

export async function setActivityStatusAction(form: FormData) {
  await requireOnboardedViewer();
  const id = String(form.get("id") ?? "");
  const status = String(form.get("status") ?? "");
  if (!uuidSchema.safeParse(id).success || !(ACTIVITY_STATUSES as readonly string[]).includes(status)) return;
  if (status === "done") return completeActivityAction(form);
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("activities").update({ status }).eq("id", id);
  if (error) console.error("[activity] status failed", { code: error.code });
  refresh();
}

/* --------------------------------------------------------------- delete -- */
export async function deleteActivityAction(form: FormData) {
  await requireOnboardedViewer();
  const id = String(form.get("id") ?? "");
  const back = safeNextLocal(String(form.get("back") ?? ""), "/activities");
  if (uuidSchema.safeParse(id).success) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("activities").delete().eq("id", id);
    if (error) console.error("[activity] delete failed", { code: error.code });
  }
  redirect(`${back}${back.includes("?") ? "&" : "?"}notice=deleted`);
}

/* ------------------------------------------------------------ reminders -- */
/** Called by the reminder bell every minute while NIGHTFALL is open. */
export async function pollRemindersAction(): Promise<{ newIds: string[]; items: ReminderItem[] }> {
  return getReminderInbox();
}

export async function dismissReminderAction(id: string): Promise<void> {
  await requireOnboardedViewer();
  if (!uuidSchema.safeParse(id).success) return;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("activities").update({ reminder_state: "dismissed" }).eq("id", id).eq("reminder_state", "delivered");
  if (error) console.error("[reminder] dismiss failed", { code: error.code });
}

export async function completeFromReminderAction(id: string): Promise<void> {
  const fd = new FormData();
  fd.set("id", id);
  await completeActivityAction(fd);
}
