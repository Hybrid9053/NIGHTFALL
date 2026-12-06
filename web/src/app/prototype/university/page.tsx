import type { Metadata } from "next";
import { UniversityScreen } from "@/prototype/screens/university";

/** Client-only screen backed by browser storage: the shell renders it after hydration. */
export const instant = false;

export const metadata: Metadata = { title: "University" };

export default function Page() {
  return <UniversityScreen />;
}
