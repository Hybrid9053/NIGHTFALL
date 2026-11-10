import { Icon } from "@/components/ui/icon";
import { cx } from "@/components/ui/primitives";
import { localeNames, locales, type Locale } from "@/i18n";
import { setLocaleAction } from "@/server/actions/profile";

/**
 * Language switcher: a plain form posting to a Server Action, so it works without JavaScript.
 * Signed out → remembered in a cookie. Signed in → saved to the profile as well.
 */
export function LanguageSwitcher({ current, label, className }: { current: Locale; label: string; className?: string }) {
  return (
    <form action={setLocaleAction} className={cx("flex items-center gap-1", className)} aria-label={label}>
      <Icon name="globe" size={14} className="mr-1 text-text-soft" />
      {locales.map((l) => (
        <button
          key={l}
          type="submit"
          name="locale"
          value={l}
          lang={l}
          aria-pressed={l === current}
          title={localeNames[l]}
          className={cx(
            "h-7 rounded-full px-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors",
            l === current ? "bg-surface-raised text-white ring-1 ring-silver/50" : "text-text-soft hover:text-platinum",
          )}
        >
          {l}
          <span className="sr-only"> — {localeNames[l]}</span>
        </button>
      ))}
    </form>
  );
}
