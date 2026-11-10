import { Icon } from "@/components/ui/icon";
import { Badge, Card } from "@/components/ui/primitives";
import type { Dictionary, Locale } from "@/i18n";
import { format } from "@/i18n";
import { workspaceTemplates } from "@/lib/workspace-templates";

export function TemplateGrid({ t, locale = "en", limit }: { t: Dictionary; locale?: Locale; limit?: number }) {
  const items = limit ? workspaceTemplates.slice(0, limit) : workspaceTemplates;
  return (
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((tpl) => (
        <li key={tpl.key}>
          <Card className="flex h-full flex-col gap-4 p-5">
            <div className="flex items-start justify-between gap-3">
              <span className="grid size-10 place-items-center rounded-[12px] border border-hairline-strong text-silver">
                <Icon name={tpl.icon} size={18} />
              </span>
              {tpl.status === "mvp" ? (
                <Badge tone="silver">{format(t.status.comingIn, { milestone: tpl.milestone })}</Badge>
              ) : (
                <Badge>{t.status.planned}</Badge>
              )}
            </div>
            <div>
              <h3 className="text-base font-medium text-white">{tpl.name[locale]}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-text-soft">{tpl.description[locale]}</p>
            </div>
          </Card>
        </li>
      ))}
    </ul>
  );
}
