import { Badge, EmptyState, PageHeader } from "@/components/ui/primitives";
import type { IconName } from "@/components/ui/icon";
import { format, type Dictionary } from "@/i18n";

/** Honest placeholder for a section that is designed but not built yet. */
export function ComingSoon({
  t,
  title,
  body,
  milestone,
  icon,
}: {
  t: Dictionary;
  title: string;
  body: string;
  milestone: string;
  icon: IconName;
}) {
  const label = format(t.status.comingIn, { milestone });
  return (
    <>
      <PageHeader eyebrow={<Badge tone="silver">{label}</Badge>} title={title} description={body} />
      <EmptyState icon={icon} title={label} />
    </>
  );
}
