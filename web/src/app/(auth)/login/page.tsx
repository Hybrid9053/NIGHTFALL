import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/auth-frame";
import { LoginForm } from "@/components/auth/auth-forms";
import { FormAlert } from "@/components/forms/fields";
import { safeNextPath } from "@/lib/auth-routes";
import { getRequestI18n } from "@/server/auth";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { t } = await getRequestI18n();
  const sp = await searchParams;
  const notice = typeof sp.notice === "string" ? sp.notice : undefined;
  const next = safeNextPath(typeof sp.next === "string" ? sp.next : undefined, "");

  return (
    <AuthCard
      title={t.auth.loginTitle}
      subtitle={t.auth.loginSubtitle}
      footer={
        <p>
          <span className="text-platinum">{t.auth.inviteOnly}</span> {t.auth.noAccount}
        </p>
      }
    >
      {notice === "signed-out" && (
        <div className="mb-5">
          <FormAlert tone="info">{t.auth.signedOut}</FormAlert>
        </div>
      )}
      <LoginForm t={t} next={next} />
    </AuthCard>
  );
}
