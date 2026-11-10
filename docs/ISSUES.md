# NIGHTFALL — Open issues & technical debt

| # | Issue | Severity | Planned fix |
|---|---|---|---|
| I-1 | GitHub remote not set up (postponed by founder). The username to use must be confirmed: the local Git identity and all existing remotes use **Hybrid9053**, but the M0 instruction said **Hybrid5390**. | Medium (no off-machine backup yet) | When the founder resumes GitHub: verify the account, create a private repo, push |
| I-2 | No off-machine backup of `~/nightfall` until a remote exists | Medium | I-1, or an encrypted local backup copy |
| I-3 | CSP allows `'unsafe-inline'` scripts (Next.js inline bootstrap). Not done in M1: a nonce CSP makes every page fully dynamic, which conflicts with partial prerendering | Low | Re-evaluate before Personal Release (M5/Phase 5) |
| I-4 | Kiswahili strings are first-draft translations | Low | Native-speaker review before the Personal Release |
| I-5 | Secret scanning uses a custom script instead of gitleaks (not installed; installation needs approval) | Low | Approve gitleaks + a pre-commit hook, or keep the script |
| I-6 | `npm audit`: 7 moderate advisories in **dev-only** tooling; production dependencies: 0 | Low | Re-check on the next dependency update; do not `--force` |
| I-7 | npm 12 blocked install scripts (e.g. esbuild postinstall). Tests and build work without them | Info | Approve specific scripts only if something breaks (`npm install-scripts ls`) |
| I-8 | ~~Supabase local stack not initialised~~ | — | **Resolved in M1** |
| I-9 | No Playwright. M1 E2E tests use a small Chrome DevTools Protocol driver (`web/tests/integration/browser.ts`) | Low | Adopt Playwright if UI tests grow (needs approval) |
| I-10 | Android app not yet moved to `android/` (kept at the root to avoid risk) | Info | Optional. Revisit when convenient; `git mv` makes it reversible |
| I-11 | ~~Locale fixed to English~~ | — | **Resolved in M1** (profile + cookie) |
| I-12 | Without JavaScript, forms still work (submit, redirects, sessions) but **error messages are not shown** after a failed submit (Next.js Cache Components limitation for `useActionState` without JS) | Low | Acceptable for now; revisit if no-JS support matters |
| I-13 | `<html lang>` is "en" in the initial HTML and switched to the user's language on hydration. Content wrappers carry the correct `lang` immediately | Low | Locale-aware root layout if Next.js adds a static-shell-friendly way |
| I-14 | Email change and avatar upload are not implemented (fields exist; email read-only) | Info | Avatar with Storage (M5); email change later |
| I-15 | Local email links expire after 1 hour (Supabase `otp_expiry` applies to both invites and recoveries) | Info | Consider a longer invite window when production SMTP is configured |
| I-16 | Production auth settings (SMTP, rate limits, MFA, leaked-password protection, site URL) are **not configured**. Local only | Medium (before deploy) | Configure and review before any production deployment |
| I-17 | The proxy calls the Auth server on every page request (`getUser`) to reject revoked sessions immediately | Info | Fine at personal scale; consider `getClaims` + short JWT expiry if latency matters |
| I-18 | Your `next dev` server on :3000 was running during M1 development. Restart it to pick up M1 (it needs `.env.local` and a running Supabase) | Info | `npm run db:start && npm run dev` |
| I-19 | "Not found" for foreign/unknown workspace ids returns HTTP 200 with a 404 marker (Next.js streams the page before access is decided). No data leaks (tested) | Low | Acceptable; revisit if a strict 404 status is needed |
| I-20 | Reminders are delivered **only inside NIGHTFALL while it is open** (bell + optional browser pop-up). No email or phone push; nothing while the app is closed (shown as late on next open) | Medium | Delivery milestone: email provider and/or Web Push + background worker (cost and privacy decision) |
| I-21 | Recently deleted workspaces are not auto-purged after 30 days yet (manual "Delete forever" works) | Low | Scheduled purge job (worker milestone) |
| I-22 | Membership management (sharing a workspace) has no UI. Roles exist and are tested | Info | Collaboration milestone |
| I-23 | The quick-add date parser can match a weekday inside product names (e.g. "monday.com"). The preview chip and "Don't use this date" undo cover it | Low | Accept; consider a smarter parser with the AI assistant |
| I-24 | Activity views load at most 2,000 activities (open + closed in the last 14 days) | Low | Pagination when a real user approaches it |
| I-25 | **No real usability sessions held yet.** Only developer walkthroughs (UX_PRINCIPLES.md §9) | Medium (before public release) | Sessions with a student, a teacher and a shopkeeper |
| I-26 | "Recurring activity" is a repeat setting on any type, not a sixth type (D-021) | Info | Confirm with the founder |
| I-27 | A repeating activity is one row: past occurrences aren't kept individually (only a completion count and last completion) | Low | Occurrence history if users need it |
| I-28 | Monthly repeats clamp to month end and then keep that day (31 Jan → 28 Feb → 28 Mar), the same as the database | Low | Anchor-day recurrence later |
| I-29 | The full dictionary is sent to the browser on each page (example placeholder texts included) | Low | Per-page dictionary subsets if page weight matters |
| I-30 | Workspace activities keep the creator's timezone; viewers in another zone see converted times (tested). All-day items never shift | Info | — |
| I-31 | The personal invite for "you@example.com" (README example) exists in the local database, unregistered | Info | Remove if not wanted |
