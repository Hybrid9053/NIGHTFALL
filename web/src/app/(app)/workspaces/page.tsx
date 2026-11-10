import type { Metadata } from "next";
import { Badge, Button, PageHeader, SectionHeader } from "@/components/ui/primitives";
import { TemplateGrid } from "@/components/workspaces/template-grid";
import { format, getDictionary } from "@/i18n";

export const metadata: Metadata = { title: "Workspaces" };

export default function WorkspacesPage() {
  const t = getDictionary();
  return (
    <>
      <PageHeader
        eyebrow={<Badge tone="silver">{format(t.status.comingIn, { milestone: "M2" })}</Badge>}
        title={t.workspaces.title}
        description={t.workspaces.intro}
      />
      <div className="mb-10">
        <Button variant="primary" icon="plus" disabled aria-describedby="create-hint">
          {t.workspaces.create}
        </Button>
        <p id="create-hint" className="mt-3 text-xs text-text-soft">
          {format(t.status.comingIn, { milestone: "M2" })}
        </p>
      </div>
      <section aria-labelledby="tpl">
        <SectionHeader id="tpl" title={t.workspaces.templates} />
        <TemplateGrid t={t} />
      </section>
    </>
  );
}
