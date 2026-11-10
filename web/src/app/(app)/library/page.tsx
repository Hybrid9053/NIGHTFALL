import type { Metadata } from "next";
import { ComingSoon } from "@/components/shell/coming-soon";
import { getRequestI18n, requireOnboardedViewer } from "@/server/auth";

export const metadata: Metadata = { title: "Library" };

export default async function LibraryPage() {
  await requireOnboardedViewer();
  const { t } = await getRequestI18n();
  return <ComingSoon t={t} title={t.library.title} body={t.library.body} milestone="M5" icon="library" />;
}
