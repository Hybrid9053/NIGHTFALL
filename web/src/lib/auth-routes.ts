/** Route classification shared by proxy.ts and tests. Pure functions — no I/O. */

/** Pages a signed-out visitor may open. Everything else requires a session. */
export const PUBLIC_PATHS = ["/login", "/forgot-password", "/auth/confirm"] as const;

/**
 * Interactive UX prototype (src/app/prototype). Client-only, uses browser-local sample data
 * and never touches Supabase, so it needs no session. Disabled in production builds unless
 * NIGHTFALL_PROTOTYPE=1 (see src/app/prototype/layout.tsx).
 */
export const PROTOTYPE_PATHS = ["/prototype"] as const;

/** Pages that need a session but are part of the auth flow (not the app). */
export const AUTH_FLOW_PATHS = ["/register", "/reset-password"] as const;

function matches(pathname: string, list: readonly string[]) {
  return list.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export function isPublicPath(pathname: string): boolean {
  return matches(pathname, PUBLIC_PATHS) || matches(pathname, PROTOTYPE_PATHS);
}

export function isAuthFlowPath(pathname: string): boolean {
  return matches(pathname, AUTH_FLOW_PATHS);
}

/**
 * Only same-origin relative paths are allowed as post-auth destinations
 * (prevents open redirects such as `//evil.com` or `https://evil.com`).
 */
export function safeNextPath(next: string | null | undefined, fallback = "/"): string {
  if (!next || typeof next !== "string") return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  if (/[\r\n]/.test(next)) return fallback;
  return next;
}

/** Shape of a Supabase email-link token hash (validated before it reaches Supabase). */
export const TOKEN_HASH_PATTERN = /^[A-Za-z0-9_-]{16,256}$/;
