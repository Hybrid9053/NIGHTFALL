import { AppShell } from "@/components/shell/app-shell";
import { getDictionary } from "@/i18n";

export default function AppLayout({ children }: LayoutProps<"/">) {
  const t = getDictionary();
  return <AppShell t={t}>{children}</AppShell>;
}
