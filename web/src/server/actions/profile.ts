"use server";

import { cookies } from "next/headers";
import type { FormState } from "@/lib/form-state";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { fieldErrors, formFields, localeSchema, profileSchema } from "@/lib/validation";
import { getViewer, LOCALE_COOKIE, localeCookieOptions, requireOnboardedViewer } from "@/server/auth";

/** Update the signed-in user's own profile. The row id comes from the verified session only. */
export async function updateProfileAction(_prev: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireOnboardedViewer();
  const raw = formFields(form, ["fullName", "locale", "timezone"]);
  const parsed = profileSchema.safeParse(raw);
  if (!parsed.success) return { status: "error", fields: fieldErrors(parsed.error), values: raw };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("profiles")
    .update({ full_name: parsed.data.fullName, locale: parsed.data.locale, timezone: parsed.data.timezone })
    .eq("id", viewer.userId);
  if (error) {
    console.error("[profile] update failed", { code: error.code });
    return { status: "error", error: error.code === "22023" ? "timezoneInvalid" : "generic", values: raw };
  }

  (await cookies()).set(LOCALE_COOKIE, parsed.data.locale, localeCookieOptions);
  return { status: "success", values: { ...parsed.data } };
}

/**
 * Language switcher. Works signed out (cookie only) and signed in (cookie + profile).
 * Setting a cookie in a Server Action makes Next.js re-render the current page in the new language.
 */
export async function setLocaleAction(form: FormData): Promise<void> {
  const parsed = localeSchema.safeParse(form.get("locale"));
  if (!parsed.success) return;

  (await cookies()).set(LOCALE_COOKIE, parsed.data, localeCookieOptions);

  const viewer = await getViewer();
  if (viewer) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("profiles").update({ locale: parsed.data }).eq("id", viewer.userId);
    if (error) console.error("[profile] locale update failed", { code: error.code });
  }
}
