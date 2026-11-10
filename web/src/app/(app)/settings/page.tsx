import type { Metadata } from "next";
import { Badge, Card, PageHeader } from "@/components/ui/primitives";
import { format, getDictionary, localeNames, locales } from "@/i18n";
import { AI_DEFAULTS } from "@/lib/ai-config";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  const t = getDictionary();
  const soon = format(t.status.comingIn, { milestone: "M1" });
  const rows: Array<{ label: string; value: string; note: string }> = [
    { label: t.settings.language, value: locales.map((l) => localeNames[l]).join(" · "), note: soon },
    { label: t.settings.aiModel, value: AI_DEFAULTS.defaultModelLabel, note: format(t.status.comingIn, { milestone: "M3" }) },
    {
      label: t.settings.budget,
      value: `USD ${AI_DEFAULTS.monthlyBudgetUsd} hard cap`,
      note: format(t.status.comingIn, { milestone: "M3" }),
    },
  ];
  return (
    <>
      <PageHeader eyebrow={<Badge tone="silver">{soon}</Badge>} title={t.settings.title} description={t.settings.body} />
      <Card className="divide-y divide-hairline p-0">
        {rows.map((r) => (
          <div key={r.label} className="flex flex-col gap-1 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-white">{r.label}</p>
              <p className="text-sm text-text-soft">{r.value}</p>
            </div>
            <Badge>{r.note}</Badge>
          </div>
        ))}
      </Card>
    </>
  );
}
