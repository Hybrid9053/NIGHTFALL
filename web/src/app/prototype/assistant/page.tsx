import type { Metadata } from "next";
import { AssistantScreen } from "@/prototype/screens/assistant";

/** Client-only screen backed by browser storage: the shell renders it after hydration. */
export const instant = false;

export const metadata: Metadata = { title: "Assistant" };

export default function Page() {
  return <AssistantScreen />;
}
