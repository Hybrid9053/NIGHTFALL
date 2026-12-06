import type { Metadata } from "next";
import { SettingsScreen } from "@/prototype/screens/settings";

/** Client-only screen backed by browser storage: the shell renders it after hydration. */
export const instant = false;

export const metadata: Metadata = { title: "Settings" };

export default function Page() {
  return <SettingsScreen />;
}
