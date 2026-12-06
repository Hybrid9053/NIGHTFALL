"use client";

import { useSyncExternalStore, type AnchorHTMLAttributes } from "react";

/** Standalone-preview routing: hash routes (#/assistant) so a single HTML file can navigate. */
export const BASE = "";

function subscribe(cb: () => void) {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
}
const read = () => window.location.hash.replace(/^#/, "").split(/[#?]/)[0] || "/";

export function useRoute(): string {
  return useSyncExternalStore(subscribe, read, () => "/");
}

export function useNavigate() {
  return (to: string) => {
    window.location.hash = to;
    window.scrollTo(0, 0);
  };
}

export function Link({ to, onClick, ...props }: { to: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  return (
    <a
      href={`#${to}`}
      onClick={(e) => {
        onClick?.(e);
        window.scrollTo(0, 0);
      }}
      {...props}
    />
  );
}

/** Read a one-off query parameter (e.g. #/assistant?q=hi) and remove it from the URL. */
export function consumeParam(name: string): string | null {
  const [path, query = ""] = window.location.hash.replace(/^#/, "").split("?");
  const params = new URLSearchParams(query);
  const v = params.get(name);
  if (v !== null) {
    params.delete(name);
    const rest = params.toString();
    history.replaceState(null, "", `#${path}${rest ? `?${rest}` : ""}`);
  }
  return v;
}
