import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { defaultLocale, getDictionary, isLocale, type Dictionary, type Locale } from "@/i18n";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Data Access Layer for identity (docs/SECURITY_REQUIREMENTS.md §2–§3).
 *
 * - Identity comes ONLY from the Supabase Auth server (`auth.getUser()`), which validates the
 *   access token AND that its session still exists — a logged-out token is rejected
 *   (verified in tests/integration/auth.int.test.ts). A user id is never taken from the client.
 * - Profile data is read with the user-scoped client, so Postgres RLS applies as a second layer.
 * - `cache()` dedupes the lookup within one request; nothing is cached across requests or users.
 */

export const LOCALE_COOKIE = "nf_locale";

export interface Profile {
  id: string;
  email: string;
  fullName: string | null;
  locale: Locale;
  timezone: string;
  onboardedAt: string | null;
  createdAt: string;
}

export interface Viewer {
  userId: string;
  email: string;
  profile: Profile;
}

const PROFILE_COLUMNS = "id, email, full_name, locale, timezone, onboarded_at, created_at";

export const getViewer = cache(async (): Promise<Viewer | null> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;

  const { data: row, error: profileError } = await supabase
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .eq("id", data.user.id)
    .maybeSingle();
  if (profileError || !row) return null;

  return {
    userId: data.user.id,
    email: data.user.email ?? row.email,
    profile: {
      id: row.id,
      email: row.email,
      fullName: row.full_name,
      locale: isLocale(row.locale) ? row.locale : defaultLocale,
      timezone: row.timezone,
      onboardedAt: row.onboarded_at,
      createdAt: row.created_at,
    },
  };
});

/** Any signed-in user (including invited users who have not finished registration). */
export async function requireViewer(): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  return viewer;
}

/** A fully registered user. Invited-but-unfinished users are sent to /register. */
export async function requireOnboardedViewer(): Promise<Viewer> {
  const viewer = await requireViewer();
  if (!viewer.profile.onboardedAt) redirect("/register");
  return viewer;
}

/** Locale for signed-out pages: the remembered cookie, else English. */
export async function getCookieLocale(): Promise<Locale> {
  const value = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(value) ? value : defaultLocale;
}

/** Dictionary for the current request: profile preference when signed in, else cookie. */
export const getRequestI18n = cache(async (): Promise<{ locale: Locale; t: Dictionary }> => {
  const viewer = await getViewer();
  const locale = viewer?.profile.locale ?? (await getCookieLocale());
  return { locale, t: getDictionary(locale) };
});

export const localeCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 24 * 365,
};
