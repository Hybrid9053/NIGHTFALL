# NIGHTFALL — web

The NIGHTFALL web platform (Next.js 16 · React 19 · TypeScript · Tailwind CSS v4 · Supabase).
Product and architecture docs live in [`../docs`](../docs). The Android app lives at the repository root and is independent of this folder.

**Current milestone: M3 My Day & unified activities.**
- **M3:** tasks, reminders, events, deadlines and goals; personal or per workspace; repeat; day/week schedule; in-app reminders (shown while NIGHTFALL is open — no email/push yet).
- **M1:** invitation-only accounts, profiles, English/Kiswahili.
- **M2:** guided workspace creation, simple lists, quick add in everyday language, My Day, archive/delete/restore.
- Not built yet: AI, notes, reminder delivery.

UX rules: `../docs/UX_PRINCIPLES.md` (binding).

**Interactive UX prototype:** `npm run dev` → http://localhost:3000/prototype (no Supabase needed, local sample data). See [`../docs/PROTOTYPE.md`](../docs/PROTOTYPE.md).

---

## Requirements
- Node.js ≥ 20.9 (developed on Node 24) and npm
- Docker (for the local Supabase stack)
- Google Chrome or Chromium (only for the integration tests' real-browser checks)

## First-time setup
```bash
cd ~/nightfall/web
npm install
npm run db:start          # starts local Supabase in Docker and applies supabase/migrations
```
Then create the two env files from the running stack. Both are gitignored; never commit them.
```bash
npx supabase status -o env   # shows API_URL, PUBLISHABLE_KEY, SECRET_KEY, MAILPIT_URL
```
| File | Contents | Loaded by |
|---|---|---|
| `.env.local` | `NEXT_PUBLIC_SITE_URL=http://localhost:3000`<br>`NEXT_PUBLIC_SUPABASE_URL=<API_URL>`<br>`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<PUBLISHABLE_KEY>` | Next.js (browser-safe values only) |
| `.env.admin.local` | `NEXT_PUBLIC_SUPABASE_URL=<API_URL>`<br>`SUPABASE_SECRET_KEY=<SECRET_KEY>`<br>`SUPABASE_MAILPIT_URL=<MAILPIT_URL>` | `npm run invite` and `npm run test:int` only. **Never loaded by Next.js** |

## Run NIGHTFALL
```bash
npm run db:start   # if not already running
npm run dev        # http://localhost:3000
```

## Create an account (invitation-only)
Public sign-up is disabled. To invite someone, including yourself:
```bash
npm run invite -- you@example.com
```
1. Open the local inbox (Mailpit) at **http://127.0.0.1:54324** and open "Your NIGHTFALL invitation".
2. Click **Accept invitation**, then press **Continue**. The token is only used when you press the button.
3. Choose your name, language and password (≥ 10 characters, letters and numbers). You land on the dashboard.

Each link is personal (bound to one email), single-use and expires after 1 hour. Running the command again for an address that has not registered yet sends a fresh link. The script refuses non-local Supabase URLs unless `--allow-remote` is passed.

## Local Supabase
| Command | What it does |
|---|---|
| `npm run db:start` | Start the stack (Postgres :54322, API :54321, Studio :54323, Mailpit :54324) |
| `npm run db:stop` | Stop the containers. Data is kept in Docker volumes |
| `npm run db:status` | Show URLs and keys |
| `npm run db:reset` | **Destroys local data**, then re-applies all migrations and `seed.sql` (empty) |
| `npx supabase migration new <name>` | Create a new migration in `supabase/migrations/` |

Local auth settings are in `supabase/config.toml`: sign-up disabled, min password 10 + letters/digits, current password required to change it, 1-hour email links, bilingual email templates in `supabase/templates/`.

## Quality gates
| Command | What it does | Needs |
|---|---|---|
| `npm run check` | Typecheck → lint (0 warnings) → unit tests → build → secret scan | nothing |
| `npm run test:db` | pgTAP database security tests (RLS, privileges, triggers) | `db:start` |
| `npm run test:int` | End-to-end identity tests: real invitations, 2 users, sessions, a real headless Chrome | `db:start` + a running app (set `NF_BASE_URL`, default `http://localhost:3100`) |

Full run:
```bash
npm run check && npm run test:db
npm run start -- -p 3100 &        # production server for the integration tests
NF_BASE_URL=http://localhost:3100 npm run test:int
```
The integration tests create throw-away users `*.@test.local` and delete them afterwards.

## Structure (M3 additions)
```
src/
  app/(app)/schedule/         day + week schedule
  app/(app)/activities/       all activities, detail view   (/tasks redirects here)
  server/activities.ts        activities, My Day, schedule, reminder inbox (RLS-scoped)
  server/actions/activities.ts
  components/activities/      quick add, row, section, edit form, reminder bell
  lib/activities.ts           types, statuses, priorities, recurrence (matches SQL)
supabase/migrations/…_m3_activities.sql
supabase/tests/database/activities_rls.test.sql
tests/integration/activities.int.test.ts   acceptance tests A–F
```

## Structure (M2 additions)
```
src/
  app/(app)/page.tsx          My Day
  app/(app)/tasks/            all tasks, task edit page
  app/(app)/workspaces/       list, Recently deleted, new (choose → review → create)
  app/(app)/w/[id]/           a workspace, its settings
  server/workspaces.ts        workspace data access (RLS-scoped)
  server/tasks.ts             tasks, My Day
  server/actions/             workspaces.ts, tasks.ts
  lib/quick-add.ts            everyday date words (EN/SW) → due date/time
  lib/dates.ts                timezone-aware dates, human due labels
  lib/starters.ts             workspace starting points
supabase/migrations/…_m2_workspaces_tasks.sql
supabase/tests/database/workspaces_rls.test.sql
tests/integration/workspaces.int.test.ts
```

## Structure (M1 additions)
```
src/
  proxy.ts                    session refresh + redirect signed-out visitors (getUser)
  server/auth.ts              identity data-access layer: getViewer / requireViewer / requireOnboardedViewer
  server/actions/auth.ts      login, logout, sign-out-everywhere, forgot/reset password, invite confirm, register
  server/actions/profile.ts   profile update, language switch
  lib/supabase/               user-scoped server client (publishable key only)
  lib/validation.ts           Zod schemas (→ i18n error keys)
  app/(auth)/                 login, forgot-password, reset-password, register, auth/confirm
  app/(app)/                  protected app (dashboard, settings, …)
  components/auth|forms|i18n|profile
supabase/
  migrations/                 version-controlled schema (profiles + RLS)
  tests/database/             pgTAP tests
  templates/                  invite + recovery emails (EN/SW)
tests/integration/            end-to-end identity tests (HTTP + headless Chrome via CDP)
scripts/invite.mjs            admin-only invitation CLI
```

## Security rules (summary)
- The browser and the Next.js server only ever hold the **publishable** key. The secret key lives in `.env.admin.local`, used by the invite CLI and the tests.
- Identity is always taken from the Auth server (`getUser()`), never from client input. Every page and Server Action re-checks it, and Postgres RLS enforces it again.
- ESLint forbids the admin client and `NEXT_PUBLIC_*SECRET*` variables under `src/`. `npm run check:secrets` scans the repo and the client bundle.
