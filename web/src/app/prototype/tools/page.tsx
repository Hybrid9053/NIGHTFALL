import type { Metadata } from "next";
import { ToolsScreen } from "@/prototype/screens/tools";

/** Client-only screen backed by browser storage: the shell renders it after hydration. */
export const instant = false;

export const metadata: Metadata = { title: "Tools" };

export default function Page() {
  return <ToolsScreen />;
}
