"use client";

import NextLink from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { AnchorHTMLAttributes } from "react";

/**
 * Routing adapter. Inside the Next.js app the prototype uses real client-side routes
 * under /prototype (no page reloads). The standalone preview build swaps this file for
 * nav-hash.tsx (see scripts/build-prototype-standalone.mjs).
 */
export const BASE = "/prototype";

const href = (to: string) => (to === "/" ? BASE : `${BASE}${to}`);

/** Current prototype route, e.g. "/", "/assistant". */
export function useRoute(): string {
  const p = usePathname() ?? BASE;
  const r = p.slice(BASE.length);
  return r === "" ? "/" : r;
}

export function useNavigate() {
  const router = useRouter();
  return (to: string) => router.push(href(to));
}

export function Link({ to, ...props }: { to: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  return <NextLink href={href(to)} {...props} />;
}

/** Read a one-off query parameter (e.g. ?q=hi) and remove it from the URL without navigating. */
export function consumeParam(name: string): string | null {
  const url = new URL(window.location.href);
  const v = url.searchParams.get(name);
  if (v !== null) {
    url.searchParams.delete(name);
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }
  return v;
}
