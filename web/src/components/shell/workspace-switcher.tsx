import { Icon } from "@/components/ui/icon";
import type { Dictionary } from "@/i18n";

/**
 * Workspace switcher — M0 renders the honest empty state.
 * M2 replaces the body with the signed-in user's workspaces (server-resolved,
 * membership-checked; the URL slug is never trusted for authorization).
 */
export function WorkspaceSwitcher({ t }: { t: Dictionary }) {
  return (
    <div>
      <p className="mb-2 px-2 text-[11px] uppercase tracking-[0.18em] text-text-soft">{t.switcher.label}</p>
      <button
        type="button"
        disabled
        aria-describedby="ws-switcher-hint"
        className="flex w-full items-center gap-3 rounded-[var(--radius-sm)] border border-hairline bg-surface px-3 py-2.5 text-left disabled:cursor-not-allowed"
      >
        <span className="grid size-8 place-items-center rounded-[10px] border border-dashed border-hairline-strong text-text-soft">
          <Icon name="plus" size={14} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm text-platinum">{t.switcher.none}</span>
          <span id="ws-switcher-hint" className="block text-[11px] text-text-soft">
            {t.switcher.hint}
          </span>
        </span>
        <Icon name="chevron" size={16} className="text-text-soft" />
      </button>
    </div>
  );
}
