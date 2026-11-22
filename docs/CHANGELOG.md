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

## M3 — My Day & unified activity management · 2026-11-10 · awaiting founder review

### Activities
- **Five types:** task, reminder, event, deadline, goal. Any of them can **repeat** (daily, weekdays, weekly, monthly, yearly, optionally until a date).
- **Statuses:** To do, In progress, Completed, Cancelled. **Priorities:** Low, Normal, High, Urgent.
- **Personal activities need no workspace.** Workspace activities keep their workspace and list.
- **Quick add on My Day, Activities and every workspace:**
  - choose the type
  - type in everyday English or Kiswahili ("tomorrow", "kesho", "Friday", "at 7 AM", "saa 14:00")
  - "Remind me to…" / "Nikumbushe…" suggests a reminder (deterministic, no AI)
  - only the fields a type needs are shown, with sensible defaults
  - a possessive like "tomorrow's lesson" is not taken as a date
- **Detail view:** type, status, when, repeat, reminder state, origin with a link to its workspace. Every field can be edited, including moving between workspaces and Personal. Delete asks for confirmation.
- Completing a repeating activity moves it to its next date and counts the completion.

### My Day (home)
- Greeting with date; quick add; progress.
- Overdue, Today (events with times), Important, Coming up, Anytime and Done today. Every item shows its origin.
- Filters: All / Personal / each workspace, and by type. Shortcuts to Schedule, Activities and workspaces.

### Schedule
- Day and Week views (Monday–Sunday): previous / Today / next, go to date, type filter.
- Repeating activities appear on each of their dates. Times are shown in the user's profile timezone, and the page says which zone that is.

### Reminders (honest scope — D-022)
- A reminder bell polls every minute and on focus. Due reminders are marked delivered **exactly once** in the database.
- Optional browser pop-ups while NIGHTFALL is open. Missed reminders are shown as late. Done / Dismiss.
- **Not delivered when NIGHTFALL is closed; no email or phone push.** The UI says so.

### Fixed
- **M2 defect:** deleting a user who had created tasks failed. Fixed and regression tested (D-024).
- Test cleanup now fails loudly instead of silently.

### Tests (all executed)
- 129 pgTAP (31 profiles + 51 workspaces + 47 activities).
- 83 unit (activities, recurrence parity with SQL, timezones, validation, the quick-add parser).
- 54 end-to-end: 30 M1 + 14 M2 + 10 M3 acceptance tests A–F, plus timezone, recurrence and exactly-once reminders.
- Migrations verified to reproduce the local schema from scratch (`supabase db diff` → empty).

## NIGHTFALL Launcher 1.0.0 · 2026-11-22 · awaiting founder review

A separate native Android Home app in `launcher/` (its own Gradle project, package `me.ibrahybrid.nightfall.launcher`). The frozen Android app and `web/` are unchanged. Details, test matrix and limitations are in `docs/LAUNCHER.md` (formerly `launcher/README.md`).
- Registers the HOME intent; Android lists it as a Home app. It never sets itself as default: settings open Android's own *Default home app* screen, and Preview runs without changing anything.
- Home pages with a configurable grid, dock, app drawer with ranked search, folders, Move mode, layout lock.
- Monochrome/grayscale/original icons with shapes; built-in clock/date/battery/agenda/frequent widgets; hosting of any third-party widget (bind dialog, configure, resize, reconfigure).
- Gestures, theme/accent/background, animation level, productivity & AI shortcut catalogue (package names only, no keys or network).
- Permissions: `EXPAND_STATUS_BAR`, `REQUEST_DELETE_PACKAGES`, optional `READ_CALENDAR`. No internet.
- Verified: 12 unit tests, lint 0 errors. Android 16 emulator: full flow, including set-default → Home key → switch back. Android 14 emulator: release build, persistence.
- **Not yet verified on the Galaxy M33:** the phone was not connected, and installation awaits approval.

## NIGHTFALL 2.0.0 · 2026-11-22 · one app: assistant + home screen

The launcher is merged into the NIGHTFALL app (`me.ibrahybrid.nightfall`); `launcher/` is gone (D-030). Home-screen docs: `docs/LAUNCHER.md`.
- One icon, **NIGHTFALL** (the assistant). The home screen is listed as a Home app; its settings are under NIGHTFALL › Settings › Home › Home screen.
- The home screen runs in its own `:home` process, so a crash in one half can't take down the other.
- Links between the halves: a new "Open NIGHTFALL assistant" gesture (the default for double-tap on new layouts), a NIGHTFALL tile first on the first-run home screen, and an "NIGHTFALL assistant" row in home-screen settings.
- Release signing: official builds are signed with the NIGHTFALL release key through a key-rotation record from the original debug key (`scripts/sign-release.sh`, D-031). Phones with 1.0.0 update in place and keep their data.
- Release build fixed: R8 failed on optional Anthropic SDK classes (`-dontwarn` rules). 1.0.0 had only ever been built as debug.
- Home-screen review fixes:
  - Widget setup is no longer lost when the theme, font size, density or language changes (handled `configChanges`).
  - A change that no longer fits (for example a smaller grid while all 7 pages are full) is refused with a message instead of silently dropping items.
  - Uninstalling an app also removes its widgets from the home screen and frees their ids.
  - The app list is `@Volatile` (written on a background thread, read on the main thread).
- MIT license; build files no longer contain machine-specific JDK paths.
- Verified: 26 unit tests (14 layout + 12 command parser), release build with R8. Galaxy M33: installed as an update over 1.0.0 (tasks, reminders, calendar and weather intact), both processes running, no crashes; old Launcher app uninstalled; One UI Home still the default.
