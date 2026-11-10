import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/auth-frame";
import { ResetPasswordForm } from "@/components/auth/auth-forms";
import { getRequestI18n, requireViewer } from "@/server/auth";

export const metadata: Metadata = { title: "New password" };

/** Reached from the recovery email (session created by the one-time link). */
export default async function ResetPasswordPage() {
  await requireViewer();
  const { t } = await getRequestI18n();
  return (
    <AuthCard title={t.auth.resetTitle} subtitle={t.auth.resetSubtitle}>
      <ResetPasswordForm t={t} />
    </AuthCard>
  );
}
