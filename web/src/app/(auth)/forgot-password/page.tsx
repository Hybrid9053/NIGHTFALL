import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-frame";
import { ForgotPasswordForm } from "@/components/auth/auth-forms";
import { getRequestI18n } from "@/server/auth";

export const metadata: Metadata = { title: "Reset password" };

export default async function ForgotPasswordPage() {
  const { t } = await getRequestI18n();
  return (
    <AuthCard
      title={t.auth.forgotTitle}
      subtitle={t.auth.forgotSubtitle}
      footer={
        <Link href="/login" className="text-platinum underline-offset-4 hover:underline">
          ← {t.auth.backToLogin}
        </Link>
      }
    >
      <ForgotPasswordForm t={t} />
    </AuthCard>
  );
}
