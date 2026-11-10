import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isAuthFlowPath, isPublicPath } from "@/lib/auth-routes";

/**
 * Runs before every page request:
 *  1. Refreshes the Supabase session cookies (required by @supabase/ssr).
 *  2. Redirects signed-out visitors away from protected pages (UX layer).
 *
 * This is NOT the security boundary on its own: every protected page and Server Action
 * re-verifies the user server-side (src/server/auth.ts) and Postgres RLS enforces access.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return response; // misconfiguration surfaces in the page with a clear error

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
      },
    },
  });

  // Do not run code between createServerClient and the auth call (Supabase SSR guidance).
  // getUser() (not getClaims()) asks the Auth server, so a token whose session was revoked
  // by logout is rejected here immediately, not only when it expires. It also refreshes
  // an expired access token using the refresh-token cookie.
  const { data } = await supabase.auth.getUser();
  const signedIn = Boolean(data?.user?.id);
  const { pathname, search } = request.nextUrl;

  if (!signedIn && !isPublicPath(pathname)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    if (pathname !== "/" && !isAuthFlowPath(pathname)) loginUrl.searchParams.set("next", `${pathname}${search}`);
    return redirectWithCookies(loginUrl, response);
  }

  if (signedIn && (pathname === "/login" || pathname === "/forgot-password")) {
    const home = request.nextUrl.clone();
    home.pathname = "/";
    home.search = "";
    return redirectWithCookies(home, response);
  }

  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

/** Keep any refreshed session cookies when redirecting. */
function redirectWithCookies(target: URL, from: NextResponse) {
  const redirect = NextResponse.redirect(target);
  for (const c of from.cookies.getAll()) redirect.cookies.set(c);
  redirect.headers.set("Cache-Control", "private, no-store");
  return redirect;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|icon.svg|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ttf|woff2?)$).*)"],
};
