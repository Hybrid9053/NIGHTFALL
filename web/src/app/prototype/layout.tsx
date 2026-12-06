import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { PrototypeShell } from "@/prototype/shell";
import { StoreProvider } from "@/prototype/store";
import "./prototype.css";

/**
 * Interactive UX prototype — isolated from the production app.
 * Client-only, local data (localStorage). No Supabase calls, no AI provider.
 * See docs/PROTOTYPE.md.
 */
export const metadata: Metadata = {
  title: { default: "Prototype", template: "%s · Prototype · NIGHTFALL" },
};

export default function PrototypeLayout({ children }: { children: ReactNode }) {
  // Never ship the prototype to production by accident.
  if (process.env.NODE_ENV === "production" && process.env.NIGHTFALL_PROTOTYPE !== "1") notFound();
  return (
    <StoreProvider>
      <PrototypeShell>{children}</PrototypeShell>
    </StoreProvider>
  );
}
