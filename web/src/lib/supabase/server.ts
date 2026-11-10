import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { supabaseEnv } from "./env";

/**
 * User-scoped Supabase client for Server Components, Server Actions and Route Handlers.
 * Uses the publishable key + the user's session cookies, so Postgres RLS always applies.
 * Create a new client per request (never share across requests).
 */
export async function createSupabaseServerClient() {
  // Request-time only: supabase-js reads the clock while initialising its session, which
  // must never happen during prerendering (Cache Components).
  await connection();
  const cookieStore = await cookies();
  const { url, publishableKey } = supabaseEnv();
  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Called from a Server Component, where cookies are read-only.
          // Safe to ignore: proxy.ts refreshes the session cookies on every request.
        }
      },
    },
  });
}
