"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { safeNextPath, TOKEN_HASH_PATTERN } from "@/lib/auth-routes";
import { authErrorKey, type FormState } from "@/lib/form-state";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  fieldErrors,
  forgotSchema,
  formFields,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "@/lib/validation";
import { LOCALE_COOKIE, localeCookieOptions, requireViewer } from "@/server/auth";

/*
 * Authentication Server Actions.
 * - Every input is validated with Zod (src/lib/validation.ts).
 * - Identity is always derived server-side from the session; no user id is accepted from the client.
 * - Next.js Server Actions reject cross-origin POSTs (built-in Origin/Host check).
 * - Errors returned to the browser are i18n keys; raw Supabase errors are logged by code only.
 */

function logAuthError(action: string, code: string | undefined, status: number | undefined) {
  console.error(`[auth] ${action} failed`, { code: code ?? "unknown", status });
}

/* ------------------------------------------------------------------ login -- */
export async function loginAction(_prev: FormState, form: FormData): Promise<FormState> {
  const raw = formFields(form, ["email", "password", "next"]);
  const parsed = loginSchema.safeParse(raw);
  if (!parsed.success) return { status: "error", fields: fieldErrors(parsed.error), values: { email: raw.email } };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error || !data.user) {
    if (error && error.code !== "invalid_credentials") logAuthError("login", error.code, error.status);
    return { status: "error", error: authErrorKey(error?.code, error?.status), values: { email: raw.email } };
  }

  // Remember the user's language preference for signed-out pages too.
  const { data: profile } = await supabase.from("profiles").select("locale").eq("id", data.user.id).maybeSingle();
  if (profile?.locale) (await cookies()).set(LOCALE_COOKIE, profile.locale, localeCookieOptions);

  redirect(safeNextPath(raw.next));
}

/* ---------------------------------------------------------------- logout -- */
export async function signOutAction(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  // scope "local": revokes this session's refresh token server-side and clears the cookies.
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) logAuthError("signOut", error.code, error.status);
  redirect("/login?notice=signed-out");
}

export async function signOutEverywhereAction(): Promise<void> {
  await requireViewer();
  const supabase = await createSupabaseServerClient();
  // scope "global": revokes every session of this user on every device.
  const { error } = await supabase.auth.signOut({ scope: "global" });
  if (error) logAuthError("signOutEverywhere", error.code, error.status);
  redirect("/login?notice=signed-out");
}

/* -------------------------------------------------------- forgot password -- */
export async function forgotPasswordAction(_prev: FormState, form: FormData): Promise<FormState> {
  const raw = formFields(form, ["email"]);
  const parsed = forgotSchema.safeParse(raw);
  if (!parsed.success) return { status: "error", fields: fieldErrors(parsed.error), values: raw };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email);
  if (error) {
    logAuthError("forgotPassword", error.code, error.status);
    if (authErrorKey(error.code, error.status) === "rateLimited") return { status: "error", error: "rateLimited", values: raw };
  }
  // Same response whether or not the account exists (no account enumeration).
  return { status: "success" };
}

/* ------------------------------------------- email link (invite / recovery) -- */
const LINK_DESTINATION = { invite: "/register", recovery: "/reset-password" } as const;

/**
 * Exchanges the one-time token from an invitation or recovery email for a session.
 * It runs on an explicit POST (the "Continue" button), never on GET, so email link
 * scanners that pre-fetch URLs cannot consume single-use tokens.
 */
export async function confirmEmailLinkAction(form: FormData): Promise<void> {
  const { token_hash, type } = formFields(form, ["token_hash", "type"]);
  const validType = type === "invite" || type === "recovery";
  const validToken = TOKEN_HASH_PATTERN.test(token_hash);
  if (!validType || !validToken) redirect("/auth/confirm?status=invalid");

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.verifyOtp({ type, token_hash });
  if (error) {
    logAuthError(`verifyOtp:${type}`, error.code, error.status);
    redirect("/auth/confirm?status=invalid");
  }
  redirect(LINK_DESTINATION[type]);
}

/* ------------------------------------------------------- complete invite -- */
export async function registerAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireViewer(); // session created by the invitation link
  if (viewer.profile.onboardedAt) redirect("/");

  const raw = formFields(form, ["fullName", "locale", "password", "confirmPassword"]);
  const parsed = registerSchema.safeParse(raw);
  const keep = { fullName: raw.fullName, locale: raw.locale };
  if (!parsed.success) return { status: "error", fields: fieldErrors(parsed.error), values: keep };

  const supabase = await createSupabaseServerClient();
  const { error: pwError } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (pwError) {
    logAuthError("register:setPassword", pwError.code, pwError.status);
    return { status: "error", error: authErrorKey(pwError.code, pwError.status), values: keep };
  }

  const { error: profileError } = await supabase
    .from("profiles")
    .update({ full_name: parsed.data.fullName, locale: parsed.data.locale, onboarded_at: new Date().toISOString() })
    .eq("id", viewer.userId);
  if (profileError) {
    logAuthError("register:profile", profileError.code, undefined);
    return { status: "error", error: "generic", values: keep };
  }

  (await cookies()).set(LOCALE_COOKIE, parsed.data.locale, localeCookieOptions);
  redirect("/");
}

/* --------------------------------------------------------- reset password -- */
export async function resetPasswordAction(_prev: FormState, form: FormData): Promise<FormState> {
  await requireViewer(); // session created by the recovery link

  const raw = formFields(form, ["password", "confirmPassword"]);
  const parsed = resetPasswordSchema.safeParse(raw);
  if (!parsed.success) return { status: "error", fields: fieldErrors(parsed.error) };

  const supabase = await createSupabaseServerClient();
  // Supabase only allows this without the current password when the session came from the
  // recovery (or invitation) link — require_current_password = true in supabase/config.toml.
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    logAuthError("resetPassword", error.code, error.status);
    return { status: "error", error: authErrorKey(error.code, error.status) };
  }

  // A password reset ends every other session (e.g. a device that may be compromised).
  const { error: soError } = await supabase.auth.signOut({ scope: "others" });
  if (soError) logAuthError("resetPassword:signOutOthers", soError.code, soError.status);

  redirect("/?notice=password-updated");
}
