import type { Metadata } from "next";
import { ComingSoon } from "@/components/shell/coming-soon";
import { getDictionary } from "@/i18n";

export const metadata: Metadata = { title: "Library" };

export default function LibraryPage() {
  const t = getDictionary();
  return <ComingSoon title={t.library.title} body={t.library.body} milestone="M5" icon="library" />;
}
