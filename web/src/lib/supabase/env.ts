/**
 * Browser-safe Supabase configuration. Only the project URL and the PUBLISHABLE key
 * are ever used by the web app. The secret/service-role key is deliberately not
 * read anywhere under src/ (it lives in .env.admin.local, which Next.js never loads).
 */
export function supabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishableKey) {
    throw new Error(
      "Supabase is not configured. Start it with `npm run db:start` and create web/.env.local (see web/README.md).",
    );
  }
  if (publishableKey.startsWith("sb_secret_")) {
    throw new Error("Refusing to start: a SECRET key was put in NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.");
  }
  return { url, publishableKey };
}

export function siteUrl(): string {
  return process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
}
