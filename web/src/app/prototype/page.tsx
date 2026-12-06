import type { Metadata } from "next";
import { HomeScreen } from "@/prototype/screens/home";

/** Client-only screen backed by browser storage: the shell renders it after hydration. */
export const instant = false;

export const metadata: Metadata = { title: "Home" };

export default function Page() {
  return <HomeScreen />;
}
