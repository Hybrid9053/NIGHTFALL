import type { Metadata } from "next";
import { ComingSoon } from "@/components/shell/coming-soon";
import { getRequestI18n, requireOnboardedViewer } from "@/server/auth";

export const metadata: Metadata = { title: "Assistant" };

export default async function AssistantPage() {
  await requireOnboardedViewer();
  const { t } = await getRequestI18n();
  return <ComingSoon t={t} title={t.assistant.title} body={t.assistant.body} milestone="M3" icon="sparkles" />;
}
