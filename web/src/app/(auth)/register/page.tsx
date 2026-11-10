import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth/auth-frame";
import { RegisterForm } from "@/components/auth/auth-forms";
import { format } from "@/i18n";
import { getRequestI18n, requireViewer } from "@/server/auth";

export const metadata: Metadata = { title: "Complete registration" };

/**
 * Invitation registration. Only reachable with the session created by a valid, unused,
 * unexpired invitation link (/auth/confirm). Public sign-up is disabled in Supabase Auth.
 */
export default async function RegisterPage() {
  const viewer = await requireViewer();
  if (viewer.profile.onboardedAt) redirect("/");
  const { locale, t } = await getRequestI18n();
  return (
    <AuthCard title={t.auth.registerTitle} subtitle={format(t.auth.registerSubtitle, { email: viewer.email })}>
      <RegisterForm t={t} email={viewer.email} locale={locale} />
    </AuthCard>
  );
}
