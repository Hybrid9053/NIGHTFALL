import type { Dictionary } from "@/i18n";
import type { IsoDate } from "@/lib/dates";
import type { TaskItem } from "@/server/tasks";
import { TaskRow } from "./task-row";

/** A titled group of tasks ("Overdue", "Today", a list name…). Renders nothing when empty unless `empty` is given. */
export function TaskSection({
  title,
  tasks,
  t,
  locale,
  today,
  back,
  showWorkspace = true,
  empty,
  tone,
  id,
}: {
  title: string;
  tasks: TaskItem[];
  t: Pick<Dictionary, "tasks" | "due">;
  locale: string;
  today: IsoDate;
  back: string;
  showWorkspace?: boolean;
  empty?: string;
  tone?: "danger";
  id?: string;
}) {
  if (tasks.length === 0 && !empty) return null;
  const headingId = id ?? `sec-${title.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className={`mb-2 flex items-center gap-2 px-2 text-xs font-semibold uppercase tracking-[0.16em] ${tone === "danger" ? "text-danger" : "text-text-soft"}`}>
        {title}
        {tasks.length > 0 && <span className="rounded-full bg-surface-raised px-2 py-0.5 text-[11px] tracking-normal text-text-soft">{tasks.length}</span>}
      </h2>
      {tasks.length === 0 ? (
        <p className="px-2 py-3 text-sm text-text-soft">{empty}</p>
      ) : (
        <ul className="space-y-0.5">
          {tasks.map((task) => (
            <TaskRow key={task.id} task={task} t={t} locale={locale} today={today} back={back} showWorkspace={showWorkspace} />
          ))}
        </ul>
      )}
    </section>
  );
}
