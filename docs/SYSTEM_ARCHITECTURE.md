# NIGHTFALL — System Architecture

> Status: **DRAFT v0.1 — awaiting approval** · 2026-11-10
> **[FACT]** verified · **[PROPOSED]** recommendation · **[OPEN]** unresolved

---

## 1. Current state (inspection 2026-11-10)

| Item | Finding |
|---|---|
| `~/nightfall` | **[FACT]** An existing **Android app** (Kotlin, Jetpack Compose, ~4,000 lines, package `me.ibrahybrid.nightfall`). Single-user and local-first. Room + SQLCipher database (tasks, notes, memories, reminders, conversations, messages, prompts). Calls Claude directly from the phone with the user's own API key, stored encrypted with an Android Keystore AES-GCM key. Has widgets, a quick-settings tile and a voice command parser. One unit test. A debug APK was built on 2026-11-08 (131 MB). |
| Git | **[FACT]** `~/nightfall` is **not** a Git repository. There is no history and no backup. |
| Web platform | **[FACT]** Does not exist. No Next.js/Supabase code anywhere in `~/nightfall`. |
| Local toolchain | **[FACT]** Node 24.21, npm 12, Docker 28.5 + Compose 2.40, PostgreSQL 18 (native, 127.0.0.1:5432), Git 2.53, JDK 21/25, Android SDK. No Supabase CLI, no pnpm. |
| Founder's existing Next.js experience | **[FACT]** `~/ibrahybrid` uses Next.js 16.4.5, React 19.3, Tailwind v4, TypeScript 5. |
| npm latest (2026-11-10) | **[FACT]** `next` 16.4.6, `@supabase/supabase-js` 2.119.0, `@anthropic-ai/sdk` 1.7.0, `supabase` CLI 3.1.0 |

**Android preservation (binding, founder directive 2026-11-10):** the existing Android app stays exactly as it is: no deletion, rewrite, restyling, data migration or connection to the web backend. Web and Android coexist. Any integration is a separately approved milestone that first explains how Android functionality and on-device data are protected (D-002 amended).

**Conflict to resolve (historic):** the directive describes a **web platform** (Next.js + Supabase, server-held API keys, multi-user). The existing code is an **on-device Android app** that holds the API key on the phone. These are compatible as two clients of one product, but not as one codebase. See `DECISION_LOG.md` D-001/D-002.

## 2. Architecture overview [PROPOSED]

A **modular monolith**: one Next.js application, one Postgres database (Supabase), one object store (Supabase Storage) and one background worker process. No microservices.

```
                          ┌──────────────────────────────────────────────┐
  Browser (desktop/       │  Next.js 16 app  (Vercel)                     │
  tablet/phone)  ───TLS──▶│  • React Server Components (UI)               │
                          │  • Server Actions / Route Handlers (API)      │
  [later] Android app ───▶│  • proxy.ts: session refresh (getClaims)      │
  (Phase 7, uses the      │  • src/server/*  ← ALL business logic         │
   same HTTP API)         │      auth · workspaces · ai · documents ·     │
                          │      university · usage · audit               │
                          └───────┬───────────────┬───────────────┬──────┘
                                  │ user JWT       │ server-only    │ server-only
                                  │ (RLS applies)  │ secrets        │
                                  ▼                ▼                ▼
                ┌──────────────────────────┐  ┌─────────────┐  ┌──────────────┐
                │ Supabase                 │  │ Anthropic   │  │ Voyage AI    │
                │ • Auth (email/password)  │  │ Messages API│  │ embeddings   │
                │ • Postgres + RLS         │  └─────────────┘  │ (M6+, opt.)  │
                │   - FTS (tsvector)       │        ▲          └──────────────┘
                │   - pgvector (M6+)       │        │                ▲
                │   - jobs table (queue)   │        │                │
                │ • Storage (private       │  ┌─────┴────────────────┴──────┐
                │   bucket "documents")    │◀─│ Worker (Node/TS, same repo) │
                └──────────────────────────┘  │ • polls jobs (SKIP LOCKED)  │
                                              │ • extract → chunk → index   │
                                              │ • runs with service key,    │
                                              │   explicit workspace checks │
                                              └─────────────────────────────┘
```

### Rules the architecture enforces

1. **The browser never holds a secret.** Only the Supabase URL and *publishable* key reach the client. Anthropic, Voyage and Supabase *secret* keys exist only in server/worker environment variables.
2. **Authorization happens twice:** in server code (explicit membership checks) **and** in Postgres RLS. A bug in one layer is caught by the other.
3. **All AI calls go through `src/server/ai/`.** That module checks budget, builds context, calls the provider and writes the usage record.
4. **The worker is the only component that uses the Supabase secret (service-role) key.** Every query it runs is scoped by an explicit `workspace_id` taken from the job row.

## 3. Frontend [PROPOSED]

| Choice | Why | Cost | Limitations | Alternative |
|---|---|---|---|---|
| **Next.js 16 (App Router) + React 19 + TypeScript** | Founder already ships Next 16. Server Components keep secrets server-side. One language end to end. | Free (MIT) | Fast-moving framework (caching APIs changed across 14→15→16). Ties best to Vercel. | SvelteKit; Remix/React Router v7; Vite SPA + separate API |
| **Tailwind CSS v4** | Already used in `~/ibrahybrid`. Design tokens become CSS variables. | Free | Long class strings. Needs discipline (extract components). | CSS Modules + vanilla-extract |
| Component primitives: **Radix UI** (via shadcn/ui-style copies) **[OPEN]** | Accessible dialogs, menus and popovers without inventing focus management. Copied code, not a runtime dependency. | Free | Must restyle to NIGHTFALL tokens. | React Aria; Headless UI |
| Icons: **lucide-react** | Already used. Thin strokes suit the aesthetic. | Free | — | Phosphor |

Structure: route groups `(auth)` for login/register/reset and `(app)/w/[workspaceSlug]/…` for workspace pages. The `workspaceSlug` in the URL is **navigation only**. The server resolves it to a workspace and verifies membership on every request (`SECURITY_REQUIREMENTS.md` §3).

## 4. Backend [PROPOSED]

The backend is **inside the Next.js app**, under `src/server/`. Pages call server actions and route handlers, which call domain services, which call Postgres.

```
src/server/
  auth/          session helpers: requireUser() → verified user id (getClaims)
  workspaces/    requireWorkspaceAccess(userId, workspaceId, minRole)
  ai/            provider interface, anthropic adapter, context builder, budget, usage
  documents/     upload intents, signed URLs, job enqueue
  retrieval/     FTS (+ vector later), grant-aware search
  university/    terms, courses, assessments, flashcards (SRS), quizzes, planner
  audit/         append-only audit writer
  db/            typed Supabase clients (user-scoped; admin client only in worker)
```

- **Validation:** every server-action and route input is parsed with **Zod** before use **[PROPOSED]**.
- **Streaming chat:** a route handler returns a streamed response (SSE-style) from the provider adapter.
- **Why not a separate backend (Spring Boot/Express)?** For a solo developer, one deployable unit with shared TypeScript types is much cheaper to build and run. A separate API becomes worthwhile when the Android client or third parties need a stable public API (Phase 7). Route handlers can be versioned under `/api/v1/` from day one, so this door stays open.

## 5. Database [PROPOSED]

**Supabase Postgres** with RLS on every application table, migrations in Git (`supabase/migrations/*.sql`) and pgTAP tests. Full schema in `DATABASE_SCHEMA.md`.

| | |
|---|---|
| Why | Real Postgres (no lock-in at the SQL level). Auth, Storage and RLS are integrated. Founder already uses Postgres. Local dev runs on Docker. |
| Cost | Free tier: $0, 500 MB DB, 2 active projects, **pauses after 1 week of inactivity, no automatic backups**. Pro: from $25/month incl. $10 compute credit, 8 GB disk, daily backups kept 7 days. (Source: supabase.com/pricing, fetched 2026-11-10.) |
| Limitations | Free-tier pausing and lack of backups make it unsuitable for real data without our own `pg_dump`. Supabase Auth is a vendor service (users can be exported). RLS mistakes are easy to make, so the test suite is mandatory. |
| Alternative | Self-hosted Postgres (Docker on a VPS) + Auth.js/Lucia-style auth + S3-compatible storage. Cheaper at scale, much more work. Neon + Clerk/Auth.js. |

## 6. Storage [PROPOSED]

- **Supabase Storage**, one **private** bucket `documents`. Object path: `{workspace_id}/{document_id}/original`. Storage RLS checks workspace membership from the first path segment.
- Uploads: the server creates a `documents` row (status `pending_upload`) and returns a **signed upload URL**. The browser uploads directly. The server then verifies size, type and sha256 and enqueues extraction.
- Downloads: short-lived (≤ 60 s) signed URLs created server-side after an access check. Files are served with `Content-Disposition: attachment` except PDFs viewed in the in-app viewer.
- Cost: Free 1 GB; Pro 100 GB then $0.0213/GB. **1 GB is about 1 semester of PDFs at most**, so storage is the first free-tier limit the founder will hit.
- Alternative: Cloudflare R2 (S3-compatible, no egress fees) **[OPEN — pricing not verified in this session]**.

## 7. AI provider layer [PROPOSED]

Summary only; details are in `AI_ARCHITECTURE.md`.

- `AiProvider` interface: `streamChat()`, `complete()`, `countTokens()`, `capabilities`. One adapter: `AnthropicProvider` using the official `@anthropic-ai/sdk`.
- Models are configured in a server-side registry (`id`, provider, prices, context size, enabled). Workspaces and users choose from that registry only.
- Every call is: **budget check → context build (grant-aware) → provider call → usage record → audit**.

## 8. Document processing [PROPOSED]

```
upload ─▶ documents.status = uploaded ─▶ jobs(kind=extract) ─▶ worker:
   1. download from Storage (service key, path from job row)
   2. sniff type (magic bytes), enforce limits (size, pages, zip ratio)
   3. extract text per page/slide   PDF: pdfjs-dist · DOCX: mammoth · PPTX: unzip + XML · TXT
   4. normalize, chunk (~800 tokens, 15% overlap, never across pages; page_start/end kept)
   5. insert document_chunks (+ tsvector generated column)
   6. [M6+] embed chunks (Voyage) → embedding column
   7. documents.status = ready | failed(error)
```

- **Why a worker and not a serverless function?** Parsing a 300-page PDF can exceed serverless time and memory limits. A worker can retry, run with resource limits and isolate parser crashes from the web app.
- **Where it runs [OPEN]:** during the personal phase, on the founder's laptop (Docker container, starts on boot) or a small VPS (~$4–6/month, *not verified*). Later options are a container host (Fly.io/Railway/Render) or Supabase Edge Functions for light jobs.
- **Libraries [PROPOSED, licences to re-verify at install]:** `pdfjs-dist` (Apache-2.0), `mammoth` (BSD-2). Avoid PyMuPDF/MuPDF (AGPL) in a commercial SaaS without legal review.
- **OCR:** deferred. Scanned PDFs are flagged as `needs_ocr`. Later options are Tesseract (local, free, slower) or the Claude vision model per page (accurate, costs tokens).

## 9. Search & retrieval [PROPOSED]

1. **M5:** Postgres full-text search (`tsvector` + GIN, `websearch_to_tsquery`, `ts_rank_cd`). Free, no extra service, and works well for exact course terms.
2. **M6+, only if the eval shows FTS misses paraphrased questions:** pgvector `halfvec(1024)` + HNSW index, **hybrid** ranking (reciprocal rank fusion of FTS and vector results). Embeddings from `voyage-4-lite` ($0.02/MTok, 200 M free tokens — docs.voyageai.com, fetched 2026-11-10).
   - **[FACT, from Anthropic skill docs]** Anthropic's API has no first-party embeddings model. **[OPEN]** Re-confirm against live docs at implementation time.

## 10. Deployment architecture [PROPOSED]

| Environment | Web | DB/Auth/Storage | Worker | Notes |
|---|---|---|---|---|
| **Local** | `next dev` on Kali | `supabase start` (Docker; ports 54321–54324, no clash with native PG on 5432) | `npm run worker` | Seeded test users only |
| **Personal (Phase 5)** | Vercel **Hobby** ($0; *personal, non-commercial use only*) at `nightfall.ibrahybrid.me` | Supabase (Free → Pro when real data is stored) | Laptop container or small VPS | Invite-only |
| **Commercial (Phase 6)** | Vercel **Pro** ($20/month, 1 TB transfer) or a container host | Supabase Pro + PITR add-on **[cost OPEN]** | Container host | Separate `staging` project |

- CI: GitHub Actions (free for public repos; private repos get a monthly minute allowance **[OPEN — verify current quota]**). Runs typecheck, lint, unit tests, `supabase db reset` + pgTAP RLS tests, and a production build.
- Secrets: Vercel/host environment variables. `.env.local` is gitignored. A `.env.example` lists names only.
- **Backups:** Free tier has none. A nightly `pg_dump` + Storage sync to the laptop (encrypted) from the first day real data exists. On Pro, add the daily backups and keep the own dump as a second copy.

## 11. Proposed repository structure [PROPOSED — see D-001]

```
~/nightfall/                 (git repo)
  docs/                      ← these blueprint docs
  android/                   ← existing Android app, moved here unchanged (needs approval)
  web/                       ← new Next.js app
    src/app/  src/server/  src/components/  src/lib/
    supabase/migrations/  supabase/tests/  supabase/seed.sql
    worker/
    tests/ (vitest unit, playwright e2e)
  .github/workflows/
```
