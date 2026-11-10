import type { IsoDate } from "@/lib/dates";
import type { ActivityItem } from "@/server/activities";
import { ActivityRow, type RowT } from "./activity-row";

/** A titled group of activities. Renders nothing when empty unless `empty` text is given. */
export function ActivitySection({
  title,
  items,
  t,
  locale,
  today,
  back,
  showOrigin = true,
  empty,
  tone,
  id,
}: {
  title: string;
  items: ActivityItem[];
  t: RowT;
  locale: string;
  today: IsoDate;
  back: string;
  showOrigin?: boolean;
  empty?: string;
  tone?: "danger";
  id?: string;
}) {
  if (items.length === 0 && !empty) return null;
  const headingId = id ?? `sec-${title.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className={`mb-2 flex items-center gap-2 px-2 text-xs font-semibold uppercase tracking-[0.16em] ${tone === "danger" ? "text-danger" : "text-text-soft"}`}>
        {title}
        {items.length > 0 && <span className="rounded-full bg-surface-raised px-2 py-0.5 text-[11px] tracking-normal text-text-soft">{items.length}</span>}
      </h2>
      {items.length === 0 ? (
        <p className="px-2 py-3 text-sm text-text-soft">{empty}</p>
      ) : (
        <ul className="space-y-0.5">
          {items.map((item) => (
            <ActivityRow key={item.id} item={item} t={t} locale={locale} today={today} back={back} showOrigin={showOrigin} />
          ))}
        </ul>
      )}
    </section>
  );
}
