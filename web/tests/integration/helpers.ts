/**
 * Integration-test helpers: drive the REAL running app over HTTP (no-JS form posts to
 * Server Actions, exactly like a browser without JavaScript) and the REAL local Supabase.
 * Requires: `npm run db:start`, a running app (`NF_BASE_URL`, default http://localhost:3100),
 * and .env.local + .env.admin.local (loaded by `npm run test:int`).
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const BASE = process.env.NF_BASE_URL ?? "http://localhost:3100";
const SUPABASE_URL = must("NEXT_PUBLIC_SUPABASE_URL");
const PUBLISHABLE = must("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
const SECRET = must("SUPABASE_SECRET_KEY");
const MAILPIT = must("SUPABASE_MAILPIT_URL");

function must(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing ${name}. Run tests with \`npm run test:int\`.`);
  return v;
}

const noPersist = { auth: { persistSession: false, autoRefreshToken: false } };
/** Service-role client — TEST HARNESS ONLY (simulates the administrator sending invites). */
export const admin: SupabaseClient = createClient(SUPABASE_URL, SECRET, noPersist);
/** Fresh anonymous client with the publishable key (what a browser could hold). */
export const publicClient = (): SupabaseClient => createClient(SUPABASE_URL, PUBLISHABLE, noPersist);

/** Sign in with the publishable key and return a user-scoped client (RLS applies). */
export async function userClient(email: string, password: string) {
  const c = publicClient();
  const { data, error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`signIn ${email}: ${error.code}`);
  return { client: c, session: data.session!, userId: data.user!.id };
}

/* ----------------------------------------------------------- cookie jar -- */
export class Jar {
  cookies = new Map<string, string>();
  header() {
    return [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ");
  }
  store(res: Response) {
    for (const sc of res.headers.getSetCookie()) {
      const [pair, ...attrs] = sc.split(";");
      const i = pair.indexOf("=");
      const name = pair.slice(0, i).trim();
      const value = pair.slice(i + 1).trim();
      const expired = attrs.some((a) => /max-age=0\b/i.test(a) || /expires=thu, 01 jan 1970/i.test(a));
      if (expired || value === "") this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }
  clone() {
    const j = new Jar();
    j.cookies = new Map(this.cookies);
    return j;
  }
  hasSession() {
    return [...this.cookies.keys()].some((k) => k.startsWith("sb-") && k.includes("auth-token"));
  }
}

export async function get(path: string, jar = new Jar()) {
  const res = await fetch(BASE + path, { headers: { cookie: jar.header() }, redirect: "manual" });
  jar.store(res);
  return { status: res.status, location: res.headers.get("location"), html: await res.text() };
}

/* --------------------------------------------------- no-JS form submits -- */
function unescapeHtml(s: string) {
  return s.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}

/** Find the first <form> on the page that contains an input named `marker`, and return its hidden inputs. */
export function extractForm(html: string, marker: string): Record<string, string> {
  const forms = html.split(/<form\b/).slice(1).map((f) => f.slice(0, f.indexOf("</form>")));
  const form = forms.find((f) => new RegExp(`name="${marker.replace(/[$]/g, "\\$")}"`).test(f));
  if (!form) throw new Error(`No form with field "${marker}" found`);
  const fields: Record<string, string> = {};
  for (const m of form.matchAll(/<input\b[^>]*>/g)) {
    const tag = m[0];
    if (!/type="hidden"/.test(tag)) continue;
    const name = tag.match(/name="([^"]*)"/)?.[1];
    if (!name) continue;
    fields[unescapeHtml(name)] = unescapeHtml(tag.match(/value="([^"]*)"/)?.[1] ?? "");
  }
  // submit-button name/value pairs (e.g. the language switcher)
  return fields;
}

/** GET `pagePath`, find the form containing `marker`, POST it with `values` (multipart, same-origin). */
export async function submit(pagePath: string, marker: string, values: Record<string, string>, jar = new Jar()) {
  const page = await get(pagePath, jar);
  if (page.status !== 200) throw new Error(`GET ${pagePath} → ${page.status} ${page.location ?? ""}`);
  const fd = new FormData();
  for (const [k, v] of Object.entries(extractForm(page.html, marker))) fd.append(k, v);
  for (const [k, v] of Object.entries(values)) fd.append(k, v);
  const res = await fetch(BASE + pagePath, {
    method: "POST",
    body: fd,
    redirect: "manual",
    headers: { cookie: jar.header(), origin: BASE },
  });
  jar.store(res);
  return { status: res.status, location: res.headers.get("location"), html: await res.text() };
}

/** Same-origin check helper: send the form with a foreign Origin header. */
export async function submitCrossOrigin(pagePath: string, marker: string, values: Record<string, string>, jar: Jar) {
  const page = await get(pagePath, jar);
  const fd = new FormData();
  for (const [k, v] of Object.entries(extractForm(page.html, marker))) fd.append(k, v);
  for (const [k, v] of Object.entries(values)) fd.append(k, v);
  const res = await fetch(BASE + pagePath, {
    method: "POST",
    body: fd,
    redirect: "manual",
    headers: { cookie: jar.header(), origin: "https://evil.example" },
  });
  return { status: res.status, location: res.headers.get("location") };
}

/* ------------------------------------------------------------ mail -- */
export async function latestEmailLink(to: string, type: "invite" | "recovery", tries = 20) {
  for (let i = 0; i < tries; i++) {
    const r = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`);
    const list = (await r.json()) as { messages: Array<{ ID: string; Created: string }> };
    for (const m of list.messages ?? []) {
      const msg = (await (await fetch(`${MAILPIT}/api/v1/message/${m.ID}`)).json()) as { HTML: string };
      const html = unescapeHtml(msg.HTML);
      const match = html.match(/href="([^"]*\/auth\/confirm\?token_hash=([^&"]+)&type=([a-z]+)[^"]*)"/);
      if (match && match[3] === type) return { url: match[1], tokenHash: match[2] };
    }
    await new Promise((res) => setTimeout(res, 250));
  }
  throw new Error(`No ${type} email for ${to}`);
}

export async function clearMailbox() {
  await fetch(`${MAILPIT}/api/v1/messages`, { method: "DELETE" });
}

export function pathOf(url: string | null) {
  if (!url) return null;
  const u = new URL(url, BASE);
  return u.pathname + u.search;
}

/** Text content of the page with tags stripped (for "does not contain" checks). */
export function visibleText(html: string) {
  return html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ");
}

/**
 * Remove throw-away users left behind by an interrupted earlier run.
 * Only touches the reserved test domain "@test.local" and only accounts older than 10 minutes.
 */
export async function cleanupStaleTestUsers() {
  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const cutoff = Date.now() - 10 * 60_000;
  for (const u of data.users) {
    if (u.email?.endsWith("@test.local") && Date.parse(u.created_at) < cutoff) await admin.auth.admin.deleteUser(u.id);
  }
}
