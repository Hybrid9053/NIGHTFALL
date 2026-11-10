import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-frame";
import { SubmitButton } from "@/components/forms/fields";
import { TOKEN_HASH_PATTERN } from "@/lib/auth-routes";
import { confirmEmailLinkAction } from "@/server/actions/auth";
import { getRequestI18n } from "@/server/auth";

export const metadata: Metadata = { title: "Continue", referrer: "no-referrer" };

/**
 * Landing page for invitation and password-recovery emails.
 * The single-use token is only exchanged when the user presses "Continue" (POST),
 * so automatic link scanners cannot consume it.
 */
export default async function ConfirmPage({ searchParams }: PageProps<"/auth/confirm">) {
  const { t } = await getRequestI18n();
  const sp = await searchParams;
  const tokenHash = typeof sp.token_hash === "string" ? sp.token_hash : "";
  const type = sp.type === "invite" || sp.type === "recovery" ? sp.type : null;
  const invalid = sp.status === "invalid" || !TOKEN_HASH_PATTERN.test(tokenHash) || !type;

  if (invalid) {
    return (
      <AuthCard
        title={t.auth.confirmInvalidTitle}
        subtitle={t.auth.confirmInvalidBody}
        footer={
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <Link href="/login" className="text-platinum underline-offset-4 hover:underline">
              {t.auth.backToLogin}
            </Link>
            <Link href="/forgot-password" className="text-platinum underline-offset-4 hover:underline">
              {t.auth.forgotLink}
            </Link>
          </div>
        }
      >
        <div aria-hidden="true" className="h-px bg-hairline" />
      </AuthCard>
    );
  }

  return (
    <AuthCard title={t.auth.confirmTitle} subtitle={type === "invite" ? t.auth.confirmInvite : t.auth.confirmRecovery}>
      <form action={confirmEmailLinkAction} className="grid">
        <input type="hidden" name="token_hash" value={tokenHash} />
        <input type="hidden" name="type" value={type} />
        <SubmitButton label={t.auth.continue} pendingLabel={t.status.loading} />
      </form>
    </AuthCard>
  );
}
