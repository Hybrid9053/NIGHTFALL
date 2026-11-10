# NIGHTFALL — Changelog

Completed work per milestone. Only verified, working functionality is listed.

## M0 — Foundation · 2026-11-10 · awaiting founder review

### Repository
- Local Git repository initialised in `~/nightfall` (branch `main`). The existing Android app was committed unchanged in the initial commit.
- `.gitignore` hardened: env files, keys and keystores, build outputs, node_modules, `.next`, Supabase local state.
- The Android app was verified intact after the initial commit: `./gradlew assembleDebug testDebugUnitTest` passed.
- Layout: the Android app stays at the repository root; the web platform is isolated in `web/`; docs are in `docs/` (D-001 option b; see the Decision Log).

### Web platform (`web/`)
- Next.js 16.4.6 + React 19.3 + TypeScript (strict) + Tailwind CSS v4, App Router, Cache Components.
- Design system:
  - Tokens are in `src/design/tokens.ts` and mirrored in `globals.css` (test-enforced).
  - Self-hosted Lato (100–600, the same files as Android).
  - Primitives: Button (primary/secondary/ghost/danger, disabled), Card, Badge, PageHeader, SectionHeader, EmptyState, Skeleton, inline icon set and the logo.
  - A living reference page at `/design`.
- App shell:
  - A responsive layout: desktop sidebar rail; mobile top bar with a focus-trapped drawer (Esc closes it, focus is restored).
  - A skip link, `aria-current` navigation and a reduced-motion respecting style.
- Navigation: Dashboard, Workspaces, Assistant, Library, Settings, plus the Design system page. Each section shows the milestone in which it becomes functional.
- Workspace foundation:
  - A typed template registry (University and Blank in MVP scope; Developer, Business, Research, Creator Studio and Personal planned).
  - A workspace switcher in its honest empty state.
- i18n: English (reference) and Kiswahili dictionaries, with key and placeholder parity tests.
- Approved AI defaults recorded in code (Claude Sonnet 5.5, USD 20 monthly hard cap). Display only; no AI calls exist yet.
- Security:
  - CSP and security headers, `X-Powered-By` removed.
  - ESLint rules banning the admin client and `NEXT_PUBLIC_` secrets in `src/`.
  - `scripts/check-secrets.mjs` scans the repo and the client bundle.
- Quality gates: `npm run check` runs typecheck, lint (0 warnings), 24 unit tests, production build and secret scan.
- CI workflow prepared (`.github/workflows/web-ci.yml`). It is inactive until the repository is pushed.

## M1 — Identity · 2026-11-10 · awaiting founder review

### Infrastructure
- Supabase CLI 3.1.0 as a dev dependency. A local stack (Postgres 17, Auth, Mailpit, Studio) runs in Docker; services M1 doesn't need (realtime, storage, edge runtime, analytics) are disabled.
- Local auth configuration in `web/supabase/config.toml`:
  - public sign-up disabled
  - password minimum 10 characters with letters and digits
  - current password required to change it
  - 1-hour single-use email links
  - bilingual invite and recovery email templates
- Version-controlled migration `20261110033014_m1_identity_profiles.sql`.
- Environment split: `.env.local` (browser-safe, loaded by Next.js) vs `.env.admin.local` (secret key, never loaded by Next.js). Both are gitignored.

### Authentication
- Invitation-only registration: `npm run invite -- email` uses the Supabase admin invite with a personal, single-use, 1-hour link. The email link opens `/auth/confirm`, and the token is exchanged only on an explicit "Continue" POST, so link scanners can't consume it. `/register` sets name, language and password.
- Login (email + password), logout (revokes the session server-side), "sign out of all devices", forgot/reset password (no account enumeration; a reset signs out other sessions).
- `proxy.ts` refreshes the session and redirects signed-out visitors. Every protected page and Server Action re-verifies identity with the Auth server (`getUser`).
- Invited users who haven't finished registration can't use the app (they are redirected to `/register`).

### Profiles
- `profiles` table: id → auth.users, email, full_name, avatar_url (https only; upload in M5), locale (en|sw), timezone (default Africa/Dar_es_Salaam, IANA-validated), onboarded_at, created_at, updated_at.
- Settings page: edit name, language and timezone; email shown read-only; initials avatar; sessions; AI defaults (display only).

### Language
- English (default) and Kiswahili for auth pages, navigation, dashboard, settings and errors.
- Language switcher on every auth page and in the app sidebar. The choice is remembered in a cookie (signed out) and in the profile (signed in), and is applied on next login.

### Security & tests
- RLS on `profiles` (own row only), column-level grants (only name, avatar, locale, timezone and onboarded_at are writable), immutable id/created_at, no client insert or delete, `anon` has no access.
- 31 pgTAP database tests, 36 unit tests and 30 end-to-end integration tests (two real users, real invitation emails, headless Chrome).
- A mutation check confirmed that weakening RLS makes the tests fail.

## M2 — Workspaces, Tasks and My Day · 2026-11-10 · awaiting founder review

### Product (per the product vision directive)
- **My Day** (home):
  - date and time-of-day greeting; "What would you like to do today?"
  - quick add; Overdue / Today / Next 7 days / Done today; progress bar
  - workspace filter chips; every item labelled with its workspace
- **First run:** a welcome with six plain-language starting points (Personal recommended). A separate message appears when all workspaces are archived or deleted.
- **Guided workspace creation:** "What do you want to organise?" → starting point → **review screen** (name, optional description, editable/removable/addable lists, colour) → create. Nothing is created before approval.
- **Workspaces:**
  - list with open-task counts; workspace page with tasks grouped by list
  - owner settings: rename, describe, colour, lists (add/rename/remove), archive (read-only, hidden from My Day)
  - Delete → **Recently deleted** (restore); **Delete forever** requires typing the name
- **Tasks:**
  - quick add in everyday English/Kiswahili ("tomorrow", "kesho", "Friday", "Ijumaa ijayo", "at 5pm", "saa 14:00"…), with a visible "Due …" preview and one-click undo
  - "More options": workspace, list, date, time, reminder, priority
  - tick to complete (optimistic, undoable)
  - edit page (title, notes, dates, reminder, priority, move to another workspace/list); delete with confirmation
- **Tasks page:** everything grouped by when it's due, workspace filter, show/hide done.
- **Reminders are stored and shown;** the UI states clearly that notifications are not sent yet (D-020).
- **Navigation simplified** to My Day · Tasks · Workspaces · Settings, with an always-visible workspace switcher.
- **Developer wording removed** from the UI: milestone codes, "Build progress", Design-system link, "Coming in M…" placeholders, AI placeholder settings. A unit test now blocks milestone codes and jargon in UI strings.

### Security
- RLS on all M2 tables via `app.is_member` / `app.can_write`. Composite FKs. Column grants. No self-joining of workspaces. Append-only audit trail of workspace lifecycle.
- A shared in-app "not found" for unknown, foreign or deleted ids (no information leak).

### Tests (all executed)
- 82 pgTAP: 31 profiles + 51 workspaces/lists/tasks/audit (incl. a "every table has RLS" guard).
- 66 unit: incl. 29 for the everyday date parser, timezone-aware dates, due labels and starters.
- 44 end-to-end: 30 identity + 14 M2. Covers a beginner shopkeeper scenario on a phone-sized screen, a Swahili teacher, cross-user isolation (pages, tampered forms, API), and archive/delete/restore/delete-forever with an audit-trail check. Two consecutive green runs.
- Mutation check: a weakened tasks RLS policy was caught by exactly the three relevant tests.
