import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { Badge, cx } from "@/components/ui/primitives";
import type { Dictionary } from "@/i18n";
import { RECOMMENDED_STARTER, STARTERS, type StarterKey } from "@/lib/starters";
import { WorkspaceIconBox } from "./workspace-badge";

/**
 * "What do you want to organise?" — big, plain-language choices. Each choice links to the
 * review step (/workspaces/new?starter=…); nothing is created until the user approves it there.
 */
export function StarterPicker({ t, compact = false }: { t: Pick<Dictionary, "starters" | "onboarding">; compact?: boolean }) {
  const ordered = [...STARTERS].sort((a, b) => (a.key === RECOMMENDED_STARTER ? -1 : b.key === RECOMMENDED_STARTER ? 1 : 0));
  return (
    <ul className={cx("grid gap-3", compact ? "sm:grid-cols-2 lg:grid-cols-3" : "sm:grid-cols-2")}>
      {ordered.map((s) => (
        <li key={s.key}>
          <Link
            href={`/workspaces/new?starter=${s.key}`}
            className="nf-card group flex h-full min-h-24 items-start gap-4 p-4 transition-colors hover:border-silver/60 focus-visible:border-silver"
          >
            <WorkspaceIconBox icon={s.icon} color={s.color} />
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-base text-white">{t.starters[s.key as StarterKey].name}</span>
                {s.key === RECOMMENDED_STARTER && <Badge tone="silver">{t.onboarding.recommended}</Badge>}
              </span>
              <span className="mt-1 block text-sm leading-relaxed text-text-soft">{t.starters[s.key as StarterKey].description}</span>
              {!compact && <span className="mt-1 block text-xs italic text-text-soft/90">{t.starters[s.key as StarterKey].example}</span>}
            </span>
            <Icon name="chevron" size={16} className="mt-1 -rotate-90 text-text-soft group-hover:text-white" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
