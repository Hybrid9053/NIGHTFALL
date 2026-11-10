import type { Metadata } from "next";
import { SubmitButton } from "@/components/forms/fields";
import { ProfileForm } from "@/components/profile/profile-form";
import { Badge, Card, PageHeader, SectionHeader } from "@/components/ui/primitives";
import { format } from "@/i18n";
import { AI_DEFAULTS } from "@/lib/ai-config";
import { formatDate, initials } from "@/lib/format";
import { signOutEverywhereAction } from "@/server/actions/auth";
import { getRequestI18n, requireOnboardedViewer } from "@/server/auth";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const viewer = await requireOnboardedViewer();
  const { locale, t } = await getRequestI18n();
  const p = viewer.profile;
  const name = p.fullName ?? viewer.email;
  const timezones = Intl.supportedValuesOf("timeZone");
  if (!timezones.includes(p.timezone)) timezones.unshift(p.timezone);

  return (
    <>
      <PageHeader title={t.profile.title} description={t.profile.subtitle} />

      <div className="grid max-w-4xl gap-10">
        <section aria-labelledby="profile-h">
          <SectionHeader id="profile-h" title={t.profile.sectionProfile} />
          <Card className="p-6 sm:p-8">
            <div className="mb-8 flex items-center gap-4">
              <span
                aria-hidden="true"
                className="grid size-14 place-items-center rounded-full border border-hairline-strong bg-surface-raised text-lg font-light tracking-wider text-silver"
              >
                {initials(name)}
              </span>
              <div>
                <p className="text-lg text-white">{name}</p>
                <p className="text-sm text-text-soft">{format(t.profile.memberSince, { date: formatDate(p.createdAt, locale, p.timezone) })}</p>
                <p className="mt-1 text-xs text-text-soft">
                  {t.profile.avatar}: {t.profile.avatarHint}
                </p>
              </div>
            </div>
            <ProfileForm
              t={t}
              initial={{ fullName: p.fullName ?? "", email: viewer.email, locale: p.locale, timezone: p.timezone }}
              timezones={timezones}
            />
          </Card>
        </section>

        <section aria-labelledby="sessions-h">
          <SectionHeader id="sessions-h" title={t.profile.sectionSessions} />
          <Card className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <p className="max-w-md text-sm leading-relaxed text-text-soft">{t.profile.sessionsBody}</p>
            <form action={signOutEverywhereAction}>
              <SubmitButton label={t.auth.signOutEverywhere} pendingLabel={t.status.loading} variant="danger" />
            </form>
          </Card>
        </section>

        <section aria-labelledby="ai-h">
          <SectionHeader id="ai-h" title={t.profile.sectionAi} />
          <Card className="divide-y divide-hairline p-0">
            {[
              { label: t.profile.aiModel, value: AI_DEFAULTS.defaultModelLabel },
              { label: t.profile.budget, value: format(t.profile.budgetValue, { amount: String(AI_DEFAULTS.monthlyBudgetUsd) }) },
            ].map((r) => (
              <div key={r.label} className="flex flex-col gap-2 px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
                <div>
                  <p className="text-sm text-white">{r.label}</p>
                  <p className="text-sm text-text-soft">{r.value}</p>
                </div>
                <Badge>{format(t.status.comingIn, { milestone: "M3" })}</Badge>
              </div>
            ))}
          </Card>
        </section>
      </div>
    </>
  );
}
