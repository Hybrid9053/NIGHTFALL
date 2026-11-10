import type { Metadata } from "next";
import { ComingSoon } from "@/components/shell/coming-soon";
import { getDictionary } from "@/i18n";

export const metadata: Metadata = { title: "Assistant" };

export default function AssistantPage() {
  const t = getDictionary();
  return <ComingSoon title={t.assistant.title} body={t.assistant.body} milestone="M3" icon="sparkles" />;
}
