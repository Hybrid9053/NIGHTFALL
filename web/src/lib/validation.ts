import { z } from "zod";
import type { ErrorKey } from "@/i18n/en";
import { locales } from "@/i18n";
import { isIsoDate, isIsoTime } from "./dates";
import { STARTER_KEYS, WORKSPACE_COLORS, WORKSPACE_ICONS } from "./starters";
import { ACTIVITY_STATUSES, ACTIVITY_TYPES, PRIORITIES, REPEAT_RULES } from "./activities";

/**
 * Input validation for every auth/profile Server Action (docs/SECURITY_REQUIREMENTS.md §7).
 * Messages are i18n ErrorKeys, translated in the UI. Pure — safe to unit test.
 * The database repeats the critical constraints (check constraints + trigger).
 */
const err = (key: ErrorKey) => ({ message: key });

/** C0/C1 controls, zero-width chars and bidi overrides (written as escapes on purpose). */
const INVISIBLE_CHARS = new RegExp("[\\u0000-\\u001f\\u007f-\\u009f\\u200b-\\u200f\\u2028-\\u202e\\u2066-\\u2069]", "g");

/** Remove control characters and collapse whitespace (names are displayed in the UI). */
export function cleanText(value: string): string {
  return value.replace(INVISIBLE_CHARS, "").replace(/\s+/g, " ").trim();
}

export const emailSchema = z
  .string(err("invalidEmail"))
  .trim()
  .toLowerCase()
  .max(254, err("invalidEmail"))
  .pipe(z.email(err("invalidEmail")));

/** Login: only presence is checked — never reveal password rules on the sign-in form. */
export const loginPasswordSchema = z.string(err("passwordRequired")).min(1, err("passwordRequired")).max(200, err("passwordRequired"));

/** New passwords: mirrors Supabase config (min 10, letters + digits). bcrypt uses 72 bytes max. */
export const newPasswordSchema = z
  .string(err("passwordTooShort"))
  .min(10, err("passwordTooShort"))
  .refine((p) => new TextEncoder().encode(p).length <= 72, err("passwordTooLong"))
  .refine((p) => /\p{L}/u.test(p) && /\d/.test(p), err("passwordWeak"));

export const fullNameSchema = z
  .string(err("nameInvalid"))
  .transform(cleanText)
  .pipe(z.string().min(1, err("nameInvalid")).max(100, err("nameInvalid")));

export const localeSchema = z.enum(locales, err("localeInvalid"));

let tzCache: Set<string> | null = null;
export function isValidTimezone(tz: string): boolean {
  tzCache ??= new Set(Intl.supportedValuesOf("timeZone"));
  return tzCache.has(tz) || tz === "UTC";
}
export const timezoneSchema = z.string(err("timezoneInvalid")).max(64, err("timezoneInvalid")).refine(isValidTimezone, err("timezoneInvalid"));

export const loginSchema = z.object({ email: emailSchema, password: loginPasswordSchema });
export const forgotSchema = z.object({ email: emailSchema });

const passwordsMatch = (v: { password: string; confirmPassword: string }) => v.password === v.confirmPassword;
const mismatch = { ...err("passwordMismatch"), path: ["confirmPassword"] };

export const resetPasswordSchema = z
  .object({ password: newPasswordSchema, confirmPassword: z.string() })
  .refine(passwordsMatch, mismatch);

export const registerSchema = z
  .object({ fullName: fullNameSchema, locale: localeSchema, password: newPasswordSchema, confirmPassword: z.string() })
  .refine(passwordsMatch, mismatch);

export const profileSchema = z.object({ fullName: fullNameSchema, locale: localeSchema, timezone: timezoneSchema });

export type FieldErrors = Partial<Record<string, ErrorKey>>;

/** Flatten a Zod error into { field: firstErrorKey }. */
export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? "form");
    out[field] ??= issue.message as ErrorKey;
  }
  return out;
}

/** Read named string fields from FormData (missing → empty string, files rejected). */
export function formFields<const K extends string>(form: FormData, keys: readonly K[]): Record<K, string> {
  const out = {} as Record<K, string>;
  for (const k of keys) {
    const v = form.get(k);
    out[k] = typeof v === "string" ? v : "";
  }
  return out;
}

/* ===================================================================== M2 == */

/** Like cleanText but keeps line breaks (for notes and descriptions). */
export function cleanMultiline(value: string): string {
  return value
    .split("\n")
    .map((line) => line.replace(INVISIBLE_CHARS, "").replace(/[ \t]+/g, " ").trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export const uuidSchema = z.uuid(err("notFound"));

export const workspaceNameSchema = z
  .string(err("workspaceNameInvalid"))
  .transform(cleanText)
  .pipe(z.string().min(1, err("workspaceNameInvalid")).max(60, err("workspaceNameInvalid")));

export const descriptionSchema = z
  .string()
  .transform(cleanMultiline)
  .pipe(z.string().max(500, err("descriptionTooLong")));

export const listNameSchema = z
  .string(err("listNameInvalid"))
  .transform(cleanText)
  .pipe(z.string().min(1, err("listNameInvalid")).max(40, err("listNameInvalid")));

export const createWorkspaceSchema = z.object({
  name: workspaceNameSchema,
  description: descriptionSchema,
  starter: z.enum(STARTER_KEYS, err("choiceInvalid")),
  icon: z.enum(WORKSPACE_ICONS, err("choiceInvalid")),
  color: z.enum(Object.keys(WORKSPACE_COLORS) as [keyof typeof WORKSPACE_COLORS], err("choiceInvalid")),
  lists: z.array(listNameSchema).max(12, err("tooManyLists")),
});

export const updateWorkspaceSchema = z.object({
  id: uuidSchema,
  name: workspaceNameSchema,
  description: descriptionSchema,
  color: z.enum(Object.keys(WORKSPACE_COLORS) as [keyof typeof WORKSPACE_COLORS], err("choiceInvalid")),
});

const optionalDate = z
  .string()
  .trim()
  .refine((v) => v === "" || isIsoDate(v), err("dateInvalid"))
  .transform((v) => (v === "" ? null : v));
const optionalTime = z
  .string()
  .trim()
  .refine((v) => v === "" || isIsoTime(v.slice(0, 5)), err("dateInvalid"))
  .transform((v) => (v === "" ? null : v.slice(0, 5)));
const optionalLocalDateTime = z
  .string()
  .trim()
  .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v), err("reminderInvalid"))
  .transform((v) => (v === "" ? null : v));
const optionalUuid = z
  .string()
  .trim()
  .refine((v) => v === "" || uuidSchema.safeParse(v).success, err("notFound"))
  .transform((v) => (v === "" ? null : v));

export const taskTitleSchema = z
  .string(err("titleRequired"))
  .transform(cleanText)
  .pipe(z.string().min(1, err("titleRequired")).max(300, err("titleTooLong")));

const activityFields = {
  type: z.enum(ACTIVITY_TYPES, err("choiceInvalid")),
  /** "" = personal activity (no workspace) */
  workspaceId: optionalUuid,
  listId: optionalUuid,
  title: taskTitleSchema,
  date: optionalDate,
  startTime: optionalTime,
  endTime: optionalTime,
  remindAt: optionalLocalDateTime,
  priority: z.enum(PRIORITIES, err("choiceInvalid")),
  repeat: z.enum(REPEAT_RULES, err("choiceInvalid")),
  repeatUntil: optionalDate,
};

type ActivityShape = {
  type: (typeof ACTIVITY_TYPES)[number];
  workspaceId: string | null;
  listId: string | null;
  date: string | null;
  startTime: string | null;
  endTime: string | null;
  repeat: (typeof REPEAT_RULES)[number];
  repeatUntil: string | null;
};

/** Plain per-type rules (mirrors the database constraints). */
function activityRules(v: ActivityShape, ctx: z.RefinementCtx) {
  const issue = (path: string, key: ErrorKey) => ctx.addIssue({ code: "custom", path: [path], message: key });
  if ((v.type === "event" || v.type === "deadline" || v.type === "reminder") && !v.date) issue("date", "dateRequired");
  if (v.type === "reminder" && !v.startTime) issue("startTime", "reminderInvalid");
  if (v.startTime && !v.date) issue("startTime", "timeNeedsDate");
  if (v.endTime && (!v.startTime || v.endTime <= v.startTime)) issue("endTime", "endBeforeStart");
  if (v.repeat !== "none" && !v.date) issue("repeat", "repeatNeedsDate");
  if (v.repeatUntil && (v.repeat === "none" || !v.date || v.repeatUntil < v.date)) issue("repeatUntil", "repeatUntilInvalid");
  if (v.listId && !v.workspaceId) issue("listId", "notFound");
}

export const createActivitySchema = z.object(activityFields).superRefine(activityRules);

export const updateActivitySchema = z
  .object({
    ...activityFields,
    id: uuidSchema,
    status: z.enum(ACTIVITY_STATUSES, err("choiceInvalid")),
    notes: z.string().transform(cleanMultiline).pipe(z.string().max(5000, err("notesTooLong"))),
  })
  .superRefine(activityRules);

/** Same-origin path for "go back" links after an action (re-uses the open-redirect guard). */
export { safeNextPath as safeNextLocal } from "./auth-routes";
