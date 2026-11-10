import type { Metadata } from "next";
import { Badge, Button, PageHeader, SectionHeader } from "@/components/ui/primitives";
import { TemplateGrid } from "@/components/workspaces/template-grid";
import { format } from "@/i18n";
import { getRequestI18n, requireOnboardedViewer } from "@/server/auth";

export const metadata: Metadata = { title: "Workspaces" };

export default async function WorkspacesPage() {
  await requireOnboardedViewer();
  const { locale, t } = await getRequestI18n();
  const soon = format(t.status.comingIn, { milestone: "M2" });
  return (
    <>
      <PageHeader eyebrow={<Badge tone="silver">{soon}</Badge>} title={t.workspaces.title} description={t.workspaces.intro} />
      <div className="mb-10">
        <Button variant="primary" icon="plus" disabled aria-describedby="create-hint">
          {t.workspaces.create}
        </Button>
        <p id="create-hint" className="mt-3 text-xs text-text-soft">
          {soon}
        </p>
      </div>
      <section aria-labelledby="tpl">
        <SectionHeader id="tpl" title={t.workspaces.templates} />
        <TemplateGrid t={t} locale={locale} />
      </section>
    </>
  );
}
