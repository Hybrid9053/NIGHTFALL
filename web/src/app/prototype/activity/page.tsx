import type { Metadata } from "next";
import { ActivityScreen } from "@/prototype/screens/activity";

/** Client-only screen backed by browser storage: the shell renders it after hydration. */
export const instant = false;

export const metadata: Metadata = { title: "Activity" };

export default function Page() {
  return <ActivityScreen />;
}
