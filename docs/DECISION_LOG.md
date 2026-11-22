# NIGHTFALL — Decision Log

> Append-only. Status values: **Proposed** (awaiting founder) · **Accepted** · **Superseded** · **Rejected**.
> Every entry: context, decision, alternatives, reasons, consequences.

---

### D-001 — Repository layout · *Proposed*
- **Context [FACT]:** `~/nightfall` holds an Android app and is not under Git. The new web platform doesn't exist yet.
- **Decision:** make `~/nightfall` a Git repo (private GitHub), commit the Android app **as-is** first, then move it into `android/` and add `web/` and `docs/` (umbrella repo).
- **Alternatives:**
  - (a) Two separate repos (`nightfall-android`, `nightfall-web`).
  - (b) Leave Android at the root and add `web/` beside it. Nothing moves, but the layout is messier.
- **Reasons:** one place for docs, decisions and issues. The move happens *after* the first commit, so it is fully reversible.
- **Consequences:** the Android build paths change (`cd android && ./gradlew …`). The move needs approval.

### D-002 — Fate of the existing Android app · *Proposed*
- **Context [FACT]:** a working local-first Android app with a BYO key, encrypted Room DB, widgets and reminders.
- **Decision:** freeze it as a personal tool (bug fixes only). In Phase 7 it becomes a client of the NIGHTFALL API. Nothing is deleted.
- **Alternatives:** keep developing both in parallel; rewrite the web app inside Android (Compose Multiplatform).
- **Reasons:** the directive's roadmap puts Android in Phase 7, and building two clients doubles a solo developer's work.
- **Consequences:** its data (tasks/notes/memories) is not synced to the web until Phase 7. A one-time import is possible later.

### D-003 — Modular monolith on Next.js · *Proposed*
- **Alternatives:** Next.js frontend + Spring Boot API (the founder knows Spring from `ZanExplore-api`); Express/Fastify API.
- **Reasons:** one language, one deploy, shared types and no inter-service auth. Lowest cost for a solo developer. Versioned `/api/v1` routes keep a public API possible.
- **Consequences:** heavy work runs in a separate worker process (D-007). The backend can be split out later if needed.

### D-004 — Supabase (Postgres + Auth + Storage) · *Proposed*
- **Alternatives:** self-hosted Postgres + Auth.js + S3/R2; Neon + Clerk; Firebase (rejected: not SQL, weak relational modelling).
- **Reasons:** real Postgres, RLS, integrated auth and storage, local Docker dev and open source (self-hostable exit path).
- **Cost [FACT, 2026-11-10]:**
  - Free $0: 500 MB DB, 1 GB storage, 5 GB egress, 50K MAU, pauses after 1 week inactive, no backups.
  - Pro from $25/month: 8 GB DB, 100 GB storage, 250 GB egress, daily backups for 7 days, $10 compute credit.
- **Consequences:** a vendor dependency for Auth (users exportable). We need our own backups while on Free.

### D-005 — Anthropic as first and only AI provider for the MVP · *Proposed*
- **Alternatives:** OpenAI or Gemini first; a provider-routing service (e.g. an aggregator API).
- **Reasons:** native document citations with page locations (key to the University workspace), an official TypeScript SDK and refusal fallback, and the founder already uses it in Android.
- **Consequences:** citation verification for other providers must be built in Phase 6.

### D-006 — Search: Postgres FTS first, pgvector only if needed · *Proposed*
- **Alternatives:** pgvector from day one; an external vector DB (Pinecone, Qdrant), rejected as an extra service and cost.
- **Reasons:** FTS is free, simple and strong on course terminology. Semantic search is added when the eval proves the need.
- **Embedding provider when needed:** Voyage `voyage-4-lite` ($0.02/MTok, 200M free tokens, 2026-11-10). Alternative: OpenAI embeddings; a local model (no API cost, needs hosting).

### D-007 — Background worker with a Postgres job queue · *Proposed*
- **Alternatives:** Vercel functions (time/memory limits), Supabase Edge Functions (CPU limits, Deno library compatibility), Inngest/Trigger.dev (another vendor), a Redis queue (another service).
- **Reasons:** reliable long jobs, parser isolation, and no new service (`FOR UPDATE SKIP LOCKED`).
- **Consequences:** the worker needs a host (**OPEN**: laptop vs. VPS during the personal phase).

### D-008 — Hosting: Vercel Hobby for personal, Pro or container host for commercial · *Proposed*
- **Cost [FACT, 2026-11-10]:**
  - Hobby: $0, **non-commercial only**, 100 GB transfer.
  - Pro: $20/month, 1 TB transfer.
- **Alternatives:** Netlify (the founder already uses it for `zanhybrid-website`); a container on Fly/Railway/VPS with `next start` (cheaper at scale, more ops).
- **Consequences:** move to Pro **before** any paid user (licence terms).

### D-009 — Citations from structured provider output only · *Proposed*
- **Decision:** citations are stored only when the provider's citation object maps to a chunk we actually sent. Free-text references are never parsed.
- **Reason:** this enforces the "never fabricate citations" rule technically, not just through the prompt.

### D-010 — Invite-only registration until Phase 6 · *Proposed*
- **Reason:** a multi-user architecture tested with two users, without operating a public service (abuse, support, legal) prematurely.

---

## Open questions (need founder input)

| # | Question | Affects | Blocking? |
|---|---|---|---|
| Q1 | Approve D-001 (git init + move Android to `android/`)? | M0 | **Yes, for M0** |
| Q2 | Default chat model: Opus 5.5 (best, ≈ $16–48/month at 10–30 turns/day) vs. Sonnet 5.5 (≈ half) vs. user-selectable with Opus default? | M3 cost | By M3 |
| Q3 | Monthly AI budget cap for yourself (proposed USD 20)? | M3 | By M3 |
| Q4 | Supabase Free (+ own backups) during development, Pro ($25) when real study data goes in? | Cost | By M5 |
| Q5 | Worker host in the personal phase: laptop (free, only when it's on) vs. small VPS (~$5, unverified)? | M5 | By M5 |
| Q6 | Domain: `nightfall.ibrahybrid.me` or a dedicated domain? | Phase 5 | No |
| Q7 | Typeface: keep Lato (matches Android) or Inter/Geist for UI legibility? | Design system | By 1.3 |
| Q8 | Target market for Goal B: Tanzania/East Africa first (Swahili, mobile money, PDPA) or global? | Phase 6 | No |
| Q9 | GitHub repo: private under `Hybrid9053`? | M0 | **Yes, for M0** |
| Q10 | University content languages: English only, or Swahili too (affects FTS config)? | M5 | By M5 |

---

## Founder decisions — 2026-11-10 (M0 approval)

| Ref | Decision | Status |
|---|---|---|
| D-001 | Local Git in `~/nightfall`: **Accepted**. Android **stays at the root** for now; the web app is isolated in `web/` (option b). Moving to `android/` is deferred (I-10). | Accepted (modified) |
| D-002 | Android app preserved and frozen; becomes an API client in Phase 7 | Accepted |
| D-003…D-010 | Architecture direction approved | Accepted |
| Q2 | Default AI model: **Claude Sonnet 5.5** | Accepted |
| Q3 | **USD 20** monthly hard budget, enforced before every API call | Accepted |
| Q4 | Supabase **Free** for development/testing only. No irreplaceable data until backup + restore is verified; review the upgrade before production | Accepted |
| Q5 | Background worker runs **locally on the Kali machine** initially | Accepted |
| Q7 | Typeface: **Lato** | Accepted |
| Q9 | GitHub: private repo. **Postponed**; username to be confirmed (I-1) | Deferred |
| Q10 | Languages: **English + Kiswahili** | Accepted |

---

## M1 decisions — 2026-11-10

### D-011 — Invitations use Supabase's admin invite, sent from a local CLI · *Accepted (M1 implementation)*
- **Alternatives:**
  - (a) A custom `invitations` table plus server-side `auth.admin.createUser`. This would require the service-role key inside the Next.js server.
  - (b) A shared invite code. Rejected by the founder.
- **Reasons:** a per-email, single-use, expiring token that Supabase issues and verifies. The secret key stays on the admin's machine (`.env.admin.local`) and is never in the web server's environment. Public sign-up is disabled at the Auth server.
- **Consequences:** no in-app "invite user" screen until there is an admin role (Phase 6).

### D-012 — Session verification with `getUser()` in the proxy and the data-access layer · *Accepted*
- **Context:** local testing showed that after logout, the old access token is rejected by `getUser()` (the Auth server checks the session) but would still pass a signature-only check until it expires.
- **Decision:** use `getUser()` for every authorization decision; never use `getSession()` or user_metadata.
- **Trade-off:** one Auth request per page load (I-17).

### D-013 — Email links are exchanged on POST, not GET · *Accepted*
- **Reason:** email security scanners pre-fetch links and would consume single-use tokens. `/auth/confirm` shows a "Continue" button that posts to a Server Action.

### D-014 — Profiles: writable columns are restricted with column grants, not only RLS · *Accepted*
- **Reason:** RLS restricts *which rows*, not *which columns*. Column grants plus an integrity trigger stop users changing id, email or created_at even on their own row.
- **Change from DATABASE_SCHEMA.md:** `display_name` became `full_name`. `ai_monthly_budget_usd_micros` and `default_model_id` are deferred to M3 (when budgets are enforced). `avatar_url`, `onboarded_at` and `email` were added.

---

## Product vision directive — 2026-11-10

### D-002 (amended) — The existing Android app is preserved and independent · *Accepted (founder directive)*
- It is not deleted, replaced, rewritten, restyled, migrated or connected to the web backend.
- Any future sync, shared account, API integration or modernisation is a **separately approved milestone**, and must first explain how existing Android functionality and on-device data are protected.
- *Supersedes the earlier wording "becomes an API client in Phase 7".*

### D-015 — Everyday simplicity is a product requirement, not a style preference · *Accepted*
- `UX_PRINCIPLES.md` is binding. User-facing features need the UX checklist (§8) before they are "done".
- Consequences for existing M0/M1 UI (small, targeted changes, not rewrites):
  - milestone codes and the "Build progress" card removed from the user interface
  - the developer "Design system" page moved out of the user navigation (still reachable at `/design`)
  - unbuilt sections removed from the menu

### D-016 — M2 scope = Workspaces + Tasks + My Day · *Accepted (directive §4, §13 pillar order)*
- **Alternatives:** workspaces only (the original M2), which would leave users with an empty structure and nothing to do daily.
- **Reason:** the first thing a user must get from NIGHTFALL is "what do I need to do today?". Tasks are the simplest everyday activity.
- AI, notes, calendar views and reminder *delivery* are explicitly **not** in M2.

### D-017 — Guided workspace creation now; AI-tailored proposals later · *Accepted*
- **M2:** "What do you want to organise?", then a familiar starting point, then a **review screen** (name and lists, all editable), then create. The user's own description is stored as the workspace description.
- **Later (with AI):** the description generates a tailored proposal shown in the same review screen. Nothing is created without approval.
- Healthcare starting points are excluded until a privacy/legal review; no compliance claims.

### D-018 — My Day shows the user's own items across their workspaces · *Accepted*
- Workspace isolation governs **AI context, sharing and access by other people**. My Day is the owner's own view of data they already have access to: every item is labelled with its workspace and can be filtered.
- The AI assistant (later) will **not** read across workspaces unless the user explicitly connects them (unchanged rule).

### D-019 — Lists instead of fixed modules per workspace · *Accepted*
- Each workspace has simple, user-editable **lists** (e.g. Shop: Daily tasks, Orders & suppliers, Stock, Payments). Starting points propose lists; users rename, add or remove them.
- **Reason:** "do not force all users into the same structure". Lists give shape without complex configuration. Richer modules (courses, documents) come in later milestones.

### D-020 — Reminders stored now, delivered later · *Accepted*
- Tasks store `remind_at` in M2 and it is shown in the UI. Sending reminders (email/push) needs a service, cost and privacy decision: a separate milestone.
- The UI must not imply a notification will be sent before delivery exists.

---

## M3 decisions — 2026-11-10

### D-021 — One `activities` table for all activity types (evolved from `tasks`) · *Accepted*
- **Alternatives:** separate tables for events, reminders, etc. (duplicated logic and RLS); a parallel new table (duplicate structure, data migration).
- **Decision:** rename `tasks` → `activities`, add `type`, times, timezone, recurrence and reminder state. Existing data is kept.
- **Recurring activities** are a *repeat setting* on any activity type (task, reminder, event, deadline, goal), not a sixth type. A repeating activity is one row that moves to its next date when completed, and the schedule shows its future dates. This avoids the "type vs. repeat" confusion for users ("a repeating event" is still an event). **Open:** confirm this interpretation of "Recurring activity" (directive §3).

### D-022 — Reminder delivery = inside NIGHTFALL while it is open (the only verifiable channel today) · *Accepted*
- **Context:** there is no email provider, no push service and no deployed background worker. Buying or deploying one is out of scope.
- **Decision:**
  - The reminder bell asks the server every minute and when the window gets focus. The database marks due reminders delivered **exactly once** (`claim_due_reminders`), so two devices or tabs never duplicate one.
  - Newly due reminders can also show a **browser pop-up while NIGHTFALL is open**, if the user allows it.
  - Missed reminders (app was closed) appear on next open, marked as late.
- **Not provided (stated plainly in the UI):** email, phone push, or anything while NIGHTFALL is closed. Those need a service plus a worker (future milestone: cost and privacy decision).

### D-023 — Times are wall-clock in the activity's timezone and shown in the viewer's timezone · *Accepted*
- Each activity stores its `time_zone` (the creator's profile zone, default Africa/Dar_es_Salaam). Reminders are absolute instants.
- Schedule and My Day convert to the **viewer's** profile timezone. All-day items keep their date.

### D-024 — M2 account-deletion defect fixed inside the M3 migration · *Accepted*
- Found during M3 inspection: users who had created tasks could not be deleted. It is not an access-control problem.
- Fixed by `owner_id … on delete cascade` and a trigger that no longer fights FK actions. Regression tested.

### D-025 — My Day sections · *Accepted*
- Overdue · Today (the schedule first, by time) · Important (high/urgent, next 14 days or undated) · Coming up (7 days) · Anytime (newest undated, max 5 — added after a walkthrough showed undated items "disappearing") · Done today.
- Plus progress, reminders, workspace and type filters, and workspace shortcuts.
- **No AI entry point** until the AI exists (UX principle: show only what works).

---

## Launcher decisions — 2026-11-22

### D-026 — The launcher is a separate app and Gradle project (`launcher/`) · *Proposed*
- **Alternatives:** turn the frozen NIGHTFALL app into a launcher (touches frozen code; one crash would take away the home screen *and* the assistant); add a module to the root build (modifies the frozen build files).
- **Decision:** a standalone project with its own package id, so it installs side by side with the assistant app and One UI Home. The root app and `web/` are untouched.

### D-027 — Layout stored as one atomic JSON file; pure, unit-tested layout engine · *Proposed*
- The whole layout is small. A database adds no value. A corrupt file is set aside and the launcher starts fresh, so the home screen can never crash-loop on bad data.

### D-028 — "Move mode" instead of drag-and-drop for rearranging (v1) · *Proposed*
- Long-press › Move, then tap the target cell, the dock, or another app (which makes a folder). It is reliable across pages and with widgets. Drag-and-drop can come later.

### D-029 — No internet permission in the launcher · *Proposed*
- Weather comes from hosted widgets (Samsung Weather or Google) instead of a built-in API. AI is reached through shortcuts to the installed Claude, ChatGPT and Gemini apps. No keys are stored anywhere.

### D-030 — One app: the launcher is merged into NIGHTFALL · *Accepted (founder, 2026-11-22)* · supersedes D-002 (freeze) and D-026
- **Why:** the founder wants one app instead of two.
- **Direction:** the launcher moved into the existing package `me.ibrahybrid.nightfall`, not the other way round. The assistant's database is encrypted with an Android Keystore key bound to that package, so data can't move to another package; this direction keeps it.
- **Risk from D-026 (one crash takes both down), mitigated:** the home-screen activities run in a separate `:home` process. They share no storage with the assistant (`launcher.json` vs. the encrypted DB and DataStore), so there is no cross-process file access.
- D-029 now applies to the home-screen code only: the app as a whole has `INTERNET` for the assistant.

### D-031 — Release signing with key rotation · *Accepted*
- 1.0.0 was signed with the maintainer's Android debug key. 2.0.0+ is signed with a dedicated release key (cert SHA-256 `23dc40e8…5a31`) using an APK Signature Scheme v3 lineage (debug → release, rotation from SDK 28), so existing installs update in place.
- The key, its passwords and the lineage live outside the repo (`~/nightfall-keys/`, git-ignored `keystore.properties`). Contributors' builds use their own debug key and install as a separate signature (uninstall the official build first).
