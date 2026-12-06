import type { Metadata } from "next";
import { MemoryScreen } from "@/prototype/screens/memory";

/** Client-only screen backed by browser storage: the shell renders it after hydration. */
export const instant = false;

export const metadata: Metadata = { title: "Memory" };

export default function Page() {
  return <MemoryScreen />;
}
