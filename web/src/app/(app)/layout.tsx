import { Suspense, type ReactNode } from "react";
import { HtmlLang } from "@/components/i18n/html-lang";
import { AppShell } from "@/components/shell/app-shell";
import { initials } from "@/lib/format";
import { getRequestI18n, requireOnboardedViewer } from "@/server/auth";
import { listWorkspaces } from "@/server/workspaces";

/**
 * Protected application area. The session is verified server-side with the Auth server
 * (not just the cookie) before anything renders; invited users who have not finished
 * registration are sent to /register. Every page and Server Action re-checks on its own.
 */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<ShellFallback />}>
      <AuthedShell>{children}</AuthedShell>
    </Suspense>
  );
}

async function AuthedShell({ children }: { children: ReactNode }) {
  const viewer = await requireOnboardedViewer();
  const [{ locale, t }, { active }] = await Promise.all([getRequestI18n(), listWorkspaces()]);
  const workspaces = active.map((w) => ({ id: w.id, name: w.name, icon: w.icon, color: w.color }));
  const name = viewer.profile.fullName ?? viewer.email;
  return (
    <div lang={locale}>
      <HtmlLang locale={locale} />
      <AppShell t={t} locale={locale} workspaces={workspaces} user={{ name, email: viewer.email, initials: initials(name) }}>
        {children}
      </AppShell>
    </div>
  );
}

function ShellFallback() {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[280px_1fr]" aria-busy="true">
      <aside className="hidden h-dvh border-r border-hairline lg:block" />
      <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-8 lg:px-12">
        <div className="h-6 w-40 animate-pulse rounded-full bg-surface-raised" />
        <div className="mt-6 h-12 w-2/3 animate-pulse rounded-[14px] bg-surface-raised" />
      </div>
    </div>
  );
}
