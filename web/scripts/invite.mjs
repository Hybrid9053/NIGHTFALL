#!/usr/bin/env node
/**
 * NIGHTFALL — send a personal, single-use invitation.
 *
 *   npm run invite -- person@example.com
 *
 * Runs on the administrator's machine only. Uses SUPABASE_SECRET_KEY from .env.admin.local
 * (a file Next.js never loads), so the secret never reaches the web app or the browser.
 * Each invitation is bound to one email address, can be used once and expires after
 * auth.email.otp_expiry (1 hour). There is no shared or universal invitation code.
 */
import { createClient } from "@supabase/supabase-js";

const email = (process.argv[2] ?? "").trim().toLowerCase();
const allowRemote = process.argv.includes("--allow-remote");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;

if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
  console.error("Usage: npm run invite -- person@example.com");
  process.exit(1);
}
if (!url || !secret) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SECRET_KEY in web/.env.admin.local (see web/README.md).");
  process.exit(1);
}
const host = new URL(url).hostname;
if (!["127.0.0.1", "localhost"].includes(host) && !allowRemote) {
  console.error(`Refusing to invite against a non-local Supabase (${host}). Pass --allow-remote only when that is intended.`);
  process.exit(1);
}

const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
const { data, error } = await admin.auth.admin.inviteUserByEmail(email);
if (error) {
  const known = { email_exists: "An account with this email already exists.", over_email_send_rate_limit: "Email rate limit reached — wait and retry." };
  console.error(`Invitation failed: ${known[error.code] ?? error.code ?? error.message}`);
  process.exit(1);
}

console.log(`✔ Invitation sent to ${data.user.email} (expires in 1 hour, single use).`);
if (["127.0.0.1", "localhost"].includes(host)) {
  console.log(`  Local inbox (Mailpit): ${process.env.SUPABASE_MAILPIT_URL ?? "http://127.0.0.1:54324"}`);
  console.log("  Open the email, click “Accept invitation”, press Continue, then set your name and password.");
}
