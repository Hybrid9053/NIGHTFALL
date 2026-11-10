import Link from "next/link";
import { FormAlert } from "@/components/forms/fields";
import { Icon } from "@/components/ui/icon";
import { Badge, Card, EmptyState, PageHeader, SectionHeader } from "@/components/ui/primitives";
import { TemplateGrid } from "@/components/workspaces/template-grid";
import { format } from "@/i18n";
import { roadmap } from "@/lib/navigation";
import { getRequestI18n, requireOnboardedViewer } from "@/server/auth";

export default async function DashboardPage({ searchParams }: PageProps<"/">) {
  const viewer = await requireOnboardedViewer();
  const { locale, t } = await getRequestI18n();
  const { notice } = await searchParams;
  const firstName = viewer.profile.fullName?.split(" ")[0];

  return (
    <>
      {notice === "password-updated" && (
        <div className="mb-8 max-w-2xl">
          <FormAlert tone="success">{t.auth.passwordUpdated}</FormAlert>
        </div>
      )}
      <PageHeader
        eyebrow={<Badge tone="silver">{t.app.milestone}</Badge>}
        title={firstName ? format(t.dashboard.greetingNamed, { name: firstName }) : t.dashboard.greeting}
        description={t.dashboard.intro}
      />

      <div className="grid gap-10 xl:grid-cols-[1fr_340px]">
        <div className="space-y-10">
          <section aria-labelledby="ws-heading">
            <SectionHeader id="ws-heading" title={t.dashboard.workspacesTitle} />
            <EmptyState
              icon="layers"
              title={t.dashboard.workspacesEmpty}
              body={t.dashboard.workspacesEmptyHint}
              action={
                <Link
                  href="/workspaces"
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-hairline-strong px-5 text-sm text-platinum transition-colors hover:border-silver"
                >
                  {t.workspaces.templates}
                  <Icon name="chevron" size={16} className="-rotate-90" />
                </Link>
              }
            />
          </section>

          <section aria-labelledby="tpl-heading">
            <SectionHeader id="tpl-heading" title={t.dashboard.templatesTitle} />
            <TemplateGrid t={t} locale={locale} limit={3} />
          </section>
        </div>

        <aside className="space-y-6">
          <Card>
            <SectionHeader title={t.dashboard.roadmapTitle} />
            <ol className="space-y-3">
              {roadmap.map((m) => (
                <li key={m.key} className="flex items-center gap-3 text-sm">
                  {m.status === "done" ? (
                    <Icon name="check" size={14} className="-mx-[3px] text-success" aria-label="done" />
                  ) : (
                    <span
                      aria-hidden="true"
                      className={
                        m.status === "current"
                          ? "size-2 rounded-full bg-silver shadow-[0_0_10px_rgba(192,192,192,0.6)]"
                          : m.status === "next"
                            ? "size-2 rounded-full border border-silver"
                            : "size-2 rounded-full bg-hairline-strong"
                      }
                    />
                  )}
                  <span className="w-7 font-medium uppercase text-text-soft">{m.key}</span>
                  <span className={m.status === "current" ? "text-white" : "text-text-soft"}>{t.roadmap[m.key]}</span>
                </li>
              ))}
            </ol>
          </Card>

          <Card>
            <div className="mb-3 flex items-center gap-3 text-silver">
              <Icon name="shield" />
              <h2 className="text-sm font-medium text-white">{t.dashboard.contextTitle}</h2>
            </div>
            <p className="text-sm leading-relaxed text-text-soft">{t.dashboard.contextBody}</p>
          </Card>
        </aside>
      </div>
    </>
  );
}
