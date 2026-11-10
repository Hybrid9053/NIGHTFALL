import type { ReactNode } from "react";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { HtmlLang } from "@/components/i18n/html-lang";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { getRequestI18n } from "@/server/auth";

/** Centered, minimal frame shared by every authentication page. */
export async function AuthFrame({ children }: { children: ReactNode }) {
  const { locale, t } = await getRequestI18n();
  return (
    <div lang={locale} className="relative flex min-h-dvh flex-col">
      <HtmlLang locale={locale} />
      {/* faint silver horizon */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(60%_100%_at_50%_0%,rgba(192,192,192,0.09),transparent_70%)]"
      />
      <header className="relative flex items-center justify-between px-5 py-5 sm:px-8">
        <Link href="/login" aria-label={t.app.name}>
          <Logo />
        </Link>
        <LanguageSwitcher current={locale} label={t.language.change} />
      </header>
      <main id="main" className="relative flex flex-1 items-start justify-center px-4 pb-16 pt-6 sm:items-center sm:pt-0">
        {children}
      </main>
      <footer className="relative px-5 pb-6 text-center text-xs text-text-soft sm:px-8">{t.app.tagline}</footer>
    </div>
  );
}

export function AuthCard({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <section className="nf-card w-full max-w-[420px] p-7 sm:p-9" aria-labelledby="auth-title">
      <h1 id="auth-title" className="text-3xl font-light tracking-tight text-white">
        {title}
      </h1>
      {subtitle && <p className="mt-2 text-sm leading-relaxed text-text-soft">{subtitle}</p>}
      <div className="mt-8">{children}</div>
      {footer && <div className="mt-8 border-t border-hairline pt-6 text-sm text-text-soft">{footer}</div>}
    </section>
  );
}

export function AuthFrameFallback() {
  return (
    <div className="flex min-h-dvh items-center justify-center px-4">
      <div className="nf-card h-[420px] w-full max-w-[420px] animate-pulse" aria-busy="true" />
    </div>
  );
}
