import type { Metadata } from "next";
import { WorkspacesScreen } from "@/prototype/screens/workspaces";

/** Client-only screen backed by browser storage: the shell renders it after hydration. */
export const instant = false;

export const metadata: Metadata = { title: "Workspaces" };

export default function Page() {
  return <WorkspacesScreen />;
}
