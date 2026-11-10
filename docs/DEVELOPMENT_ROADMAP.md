# NIGHTFALL — Development Roadmap

> Status: **DRAFT v0.1** · 2026-11-10
> Rule: one milestone at a time. A milestone is "done" only when its completion criteria pass. A demo isn't enough.
> Effort estimates are **rough, part-time (≈ 15 h/week) solo estimates with Claude Code assistance**. Treat them as planning ranges, not promises.

---

## Phase 1 — Product foundation

| # | Deliverable | Status |
|---|---|---|
| 1.1 | Environment & repository inspection | ✅ Done 2026-11-10 |
| 1.2 | PRD, Architecture, Database, Security, AI, Roadmap, Decision Log | ✅ Approved 2026-11-10; updated for the product vision directive (v0.2) |
| 1.3 | Design system (living page + tokens) and `UX_PRINCIPLES.md` | ✅ Tokens/components in M0; UX principles 2026-11-10 |
| 1.4 | Local Git; Android preserved at the root; web app in `web/` | ✅ Done (M0) |

## Phase 2 — NIGHTFALL Core

### M0 — Foundation (≈ 1 week)
- `web/` Next.js 16 + TS strict + Tailwind v4 scaffold, ESLint (including the rule banning the admin client), Prettier, Vitest.
- Supabase CLI via `npx supabase` (no global install), `supabase init`, local stack on Docker.
- Design tokens in CSS variables. Base layout shell (sidebar, workspace switcher placeholder, top bar).
- GitHub repo (private) + Actions: typecheck, lint, test, build.
- `.env.example`, `.gitignore`, `README.md` (dev setup).

**Done when:** `npm run dev` shows the shell. CI is green on an empty PR. `supabase start` and `supabase db reset` work locally. No secret is in Git (verified by grep).

### M1 — Identity (≈ 1–2 weeks)
- Register (invite-only flag), login, logout, password reset, email confirmation (local Inbucket/Mailpit).
- `profiles` table + trigger, profile & settings page, timezone.
- `proxy.ts` session refresh. `requireUser()`.
- Sessions: sign out everywhere.

**Done when:** a full auth flow works locally, protected routes redirect, and the pgTAP tests prove that `profiles` is owner-only.

> **Status:** M0 ✅ · M1 ✅ · M2 ✅ · M3 (My Day & unified activities) built 2026-11-10, awaiting review. The founder set M3 = My Day & activities (not the earlier proposed notes milestone).

### M2 — Workspaces, Tasks and My Day (revised 2026-11-10 per the product vision directive)
**Problem solved:** people don't see what they need to do today, and their roles are mixed together.

- **Workspaces:**
  - `workspaces`, `workspace_members` (owner/editor/viewer), the `is_member()` helper, RLS, composite-FK isolation, `audit_events`.
  - Guided creation: "What do you want to organise?" → a familiar starting point (Personal, School, University, Teaching, Shop or business, Something else) → **review screen** (name, lists, all editable) → create.
  - Rename, change icon and colour, archive, **Delete → Recently deleted (restore for 30 days)**, permanent delete with typed confirmation.
  - Always-visible active workspace; workspace switcher.
- **Lists** (`workspace_lists`): simple task lists per workspace, proposed by the starting point (e.g. Teaching → Lesson planning, Marking). Add, rename and remove.
- **Tasks:**
  - Quick add in everyday language (EN/SW date words: "tomorrow", "kesho", "Friday"…) with a visible preview before saving.
  - Due date and optional time, reminder time (*stored*; delivery later), priority, list, notes, done/undone, delete.
- **My Day** (home): first-run guidance; today and overdue; next 7 days; done today; progress. Items are labelled by workspace and can be filtered by workspace.
- **Navigation simplified:** My Day · Tasks · Workspaces · Settings. No technical wording in the UI.

**Not in M2:** AI, notes, calendar views, reminder delivery, collaboration UI, documents.

**Done when:**
- pgTAP: every new table is isolated across two users; cross-workspace links are impossible; viewers can't write; deleted workspaces are hidden.
- End-to-end: a beginner scenario runs from start to finish on desktop and mobile; cross-user access to workspaces and tasks is denied; tampered form posts are rejected.
- UX checklist (`UX_PRINCIPLES.md` §8) recorded.

### Proposed order after M2 (**awaiting founder approval**, not started)
| Proposed | Milestone | Why this order |
|---|---|---|
| M3 | Notes & ideas + weekly planning view | Completes the everyday core (pillars 1, 4, 5) without AI cost |
| M4 | AI assistant (provider layer, chat, budget cap, workspace context, "remind me…" with confirmation) | AI then has real tasks and notes to help with |
| M5 | Reminder delivery (email first; push later) | Needs a sending service: a cost and privacy decision |
| M6+ | University depth: documents, cited answers, flashcards, quizzes, study planner | Unchanged content, renumbered |
| Later | Custom workspace from your own words (AI), more templates (incl. healthcare only after a compliance review), integrations, export/deletion UI, Personal Release | |

The older M3–M8 sections below remain the detailed reference until this order is approved.

## Phase 3 — AI intelligence

### M3 — AI chat (≈ 2 weeks)
- `AiProvider` interface + `AnthropicProvider` (official SDK), model registry, streaming route.
- `conversations`, `messages`, `usage_records`. Budget cap and rate limit.
- Workspace instructions in the system prompt. Context mode = WORKSPACE only.
- Chat UI: streaming, stop, retry, error/refusal states, the "context used" panel and a usage page.

**Done when:**
- A real Claude conversation is persisted and reloads.
- `usage_records` cost matches a hand calculation for 3 requests.
- The budget cap blocks a call in a test.
- An API key is absent from the client bundle (grep test).
- A cross-user conversation read is denied (test).

## Phase 4 — University workspace

### M4 — Academic structure (≈ 1–2 weeks)
Terms, courses, assessments (deadlines, weights, grades), tasks linked to courses, and a dashboard with upcoming deadlines.
**Done when:** the founder's real current semester is entered and the dashboard is correct. RLS tests are extended to the new tables.

### M5 — Documents & search (≈ 2–3 weeks)
- Private bucket, signed upload, magic-byte validation, quotas.
- Worker + `jobs` queue. PDF/DOCX/PPTX/TXT extraction with page numbers. Chunking.
- FTS search UI: search the library, filter by course or past papers, open at the matching page.
- Delete document (cascade + Storage).

**Done when:**
- 1 real course (≥ 10 files, mixed formats) is ingested.
- Every chunk has the correct page numbers (spot-check of 20).
- A malicious-file test set is rejected.
- Storage cross-access tests pass.
- A failed job shows a clear error and can be retried.

### M6 — Grounded tutoring (≈ 2 weeks)
- Retrieval → document blocks with citations → `message_citations` → citation UI + PDF viewer jump.
- Grounding badge, honesty contract, course-scoped questions.
- Eval set (30 questions) + harness. Decide on pgvector **only** if the eval shows FTS misses.

**Done when:** the eval reaches ≥ 85% correct, 100% valid citations and correct handling of the 5 unanswerable questions. Retrieval isolation tests (§10.4) pass.

### M7 — Study tools (≈ 2–3 weeks)
Revision notes, flashcards with SM-2 review, quizzes with attempts and scores, past-paper organisation.
**Done when:** the founder completes one real revision cycle for one course using only NIGHTFALL. The SRS scheduling unit tests pass.

### M8 — Planner & progress (≈ 1–2 weeks)
Deterministic study scheduler from deadlines and available hours, a weekly view, and progress per course.
**Done when:** the schedule regenerates correctly when a deadline moves (unit tests) and the founder uses it for 2 weeks.

## Phase 5 — Personal release (≈ 2 weeks)
- Responsive pass (phone/tablet/desktop), accessibility pass (keyboard, contrast, screen reader smoke test).
- PERSONAL and CONNECTED context modes (grants + tests).
- Data export, account deletion, backups + **tested restore**, `RUNBOOK.md`.
- Deploy: Vercel Hobby + Supabase project + worker host. Domain `nightfall.ibrahybrid.me`.
- Security review (ASVS L1 checklist), `npm audit`, Supabase advisors.

**Done when:**
- The production URL works over HTTPS.
- A restore from backup has been performed successfully.
- The security test suite passes against staging.
- The founder has used it for 4 weeks (the success metrics in the PRD).

Deployment is only called "successful" after these checks are run and recorded.

## Phase 6 — Public platform (later, ≈ 2–3 months)
Template architecture (University, Student, Lecturer, Researcher, Developer, Business, Personal), custom workspace builder (natural language → reviewed config → approval → create), more providers, BYO key, billing and plans **[OPEN: Stripe vs. local mobile-money provider]**, usage limits per plan, onboarding, monitoring (error tracking, uptime), support, terms/privacy policy reviewed by a qualified person, MFA, malware scanning, staging environment.

## Phase 7 — Ecosystem (later)
- Android: **any** connection between the existing Android app and the web platform (shared accounts, sync, API, modernisation) is a **separately approved milestone**. It must first explain how existing Android functionality and on-device data are protected. Until then the Android app is untouched.
- Desktop (PWA first).
- Integrations: calendar, Drive, GitHub.
- Automations with approval gates.
- Collaboration (shared workspaces, which the schema already supports).
- Advanced professional workspaces, with healthcare only after a compliance review.

---

## Dependencies

```
M0 → M1 → M2 ──→ M3 ──→ M6 → M7
              └→ M4 → M5 ─┘        M4 → M8
M2 security suite is a prerequisite for every later table.
M5 (worker) is a prerequisite for M6, M7, export.
```

## Testing requirements (all milestones)

| Layer | Tool | Required for |
|---|---|---|
| Database / RLS | pgTAP via `supabase test db` | Every table, every policy |
| Domain logic | Vitest | Budget math, SRS scheduling, chunking, citation mapping, scheduler |
| Server actions / API | Vitest against local Supabase | Every mutation: happy path + cross-user denial |
| E2E | Playwright | Auth flow, create workspace, upload → ask → citation (smoke) |
| AI quality | Eval harness (§8 of AI doc) | Prompt/retrieval/model changes |

## Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Scope creep (building templates/marketplace early) | High | High | Strict milestone gates. Non-goals list |
| Product too complicated for ordinary users | High | High | `UX_PRINCIPLES.md`, beginner scenarios per milestone, real usability sessions before public release |
| RLS mistake leaks data | Medium | Critical | Two-layer authz, pgTAP for every table, CI check for RLS-disabled tables |
| AI costs exceed budget | Medium | Medium | Hard cap, caching, model choice, usage page |
| Supabase free-tier pause/no backups loses data | High (if on Free) | High | Own nightly dumps. Move to Pro before storing irreplaceable data |
| PDF extraction quality (scanned or columnar layouts) | High | Medium | Flag `needs_ocr`. Eval on real docs early (M5) |
| Framework churn (Next.js caching changes) | Medium | Low–Med | Pin versions, upgrade deliberately |
| Solo-dev burnout / time | High | High | Small milestones, each independently useful |
| Two codebases (Android + web) diverge | Medium | Medium | Android is preserved unchanged; any integration needs its own approved milestone |
| Copyright of uploaded course materials (public platform) | Medium | Medium | Private-only storage, no sharing features. ToS review before Phase 6 |

## Progress records
- `docs/CHANGELOG.md`: completed features per milestone (created at M0).
- `docs/ISSUES.md`: known issues and tech debt (created at M0).
- `docs/DECISION_LOG.md`: append-only decisions.
