# NIGHTFALL — Database Schema

> Status: **DRAFT v0.1 — proposal only, no migrations written** · 2026-11-10
> Target: Supabase Postgres. All ids are `uuid` (`gen_random_uuid()`). All timestamps are `timestamptz` (UTC).
> **[PROPOSED]** unless marked otherwise.

---

## 1. Design principles

1. **Every workspace-owned row carries `workspace_id`**, including child rows such as chunks and messages. RLS stays a cheap single-column check and never needs a join chain.
2. **Composite foreign keys prevent cross-workspace links.** A task can only reference a project in the *same* workspace: `foreign key (project_id, workspace_id) references projects(id, workspace_id)`. Each parent declares `unique (id, workspace_id)`. This makes "task in workspace A pointing at a course in workspace B" impossible at the database level.
3. **Soft delete for user-facing containers** (`workspaces`, `documents`) with `deleted_at`, followed by a purge job (hard delete + Storage removal) after 30 days. **Hard delete for everything else** (cascade from the parent).
4. **No speculative tables.** The directive's suggested list was reviewed. What changed:
   - `workspace_roles` became an enum, not a table.
   - `workspace_instructions` became a column (plus history in `audit_events`).
   - `integrations` and `subscriptions` are **deferred** (designed in §6, not created).
   - University-specific tables are added because they are the MVP.
5. **Enums** are Postgres enums for small fixed sets. Template keys are `text` with a check constraint, because templates will grow.

## 2. Entity-relationship overview

```
auth.users (Supabase)
   │ 1:1
profiles ───────────────┐
   │ 1:N                │ 1:N
workspace_members N:1 workspaces ──1:N── projects ──1:N── tasks
                         │                                  ▲ (course_id optional)
                         ├──1:N── academic_terms ──1:N── courses ──1:N── assessments
                         │                                  │
                         ├──1:N── documents ──1:N── document_chunks
                         │           ▲ course_id (optional)
                         ├──1:N── conversations ──1:N── messages ──1:N── message_citations ─▶ document_chunks
                         │           └──1:N── context_grants ─▶ workspaces (CONNECTED mode)
                         ├──1:N── notes
                         ├──1:N── flashcard_decks ──1:N── flashcards ──1:N── flashcard_reviews
                         ├──1:N── quizzes ──1:N── quiz_questions ; quizzes ──1:N── quiz_attempts
                         └──1:N── study_plan_items
profiles ──1:N── personal_memories           (PERSONAL mode source)
profiles ──1:N── usage_records ; audit_events ; jobs (system)
```

## 3. Tables — core

### `profiles`
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | = `auth.users.id`, `on delete cascade` |
| display_name | text | 1–80 chars |
| timezone | text | IANA, default `'Africa/Dar_es_Salaam'` |
| locale | text | default `'en'` |
| ai_monthly_budget_usd_micros | bigint | default 20_000_000 (USD 20). Hard cap enforced server-side |
| default_model_id | text | must exist in the server model registry |
| created_at / updated_at | timestamptz | |

Row creation: a trigger on `auth.users` insert (`security definer`, fixed `search_path`).

### `workspaces`
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| owner_id | uuid FK → profiles | `on delete cascade` |
| name | text | 1–60 |
| slug | text | URL slug, `unique (owner_id, slug)` |
| description | text | ≤ 500 |
| template_key | text | `'blank' \| 'university' \| …` (check constraint) |
| template_version | int | lets templates evolve without breaking old workspaces |
| ai_instructions | text | ≤ 8,000 chars, appended to the system prompt |
| appearance | jsonb | `{icon, accent}` validated by Zod; never rendered as HTML |
| settings | jsonb | template-specific (e.g. University: `{institution, programme, year}`) |
| status | enum `workspace_status` | `active \| archived` |
| deleted_at | timestamptz null | soft delete |
| created_at / updated_at | | |
| | | `unique (id, owner_id)`; index `(owner_id) where deleted_at is null` |

### `workspace_members`
| Column | Type | Notes |
|---|---|---|
| workspace_id | uuid FK | |
| user_id | uuid FK → profiles | |
| role | enum `workspace_role` | `owner \| editor \| viewer` |
| created_at | | PK `(workspace_id, user_id)`; index `(user_id)` |

The owner gets a member row too (inserted by trigger). **All RLS checks use membership, never `owner_id` directly**, so collaboration later needs no policy rewrite. The MVP UI only ever creates owner rows.

### `projects`, `tasks`, `notes`
- `projects(id, workspace_id, name, description, status enum active|done|archived, created_at, updated_at, unique(id, workspace_id))`
- `tasks(id, workspace_id, project_id null, course_id null, assessment_id null, title, notes, due_at, priority smallint 0–3, status enum todo|doing|done, completed_at, created_by, created_at, updated_at)`. Composite FKs to projects/courses/assessments. Index `(workspace_id, status, due_at)`.
- `notes(id, workspace_id, course_id null, title, body_md, source enum user|ai_generated, source_message_id null, pinned, created_at, updated_at)`. Index `(workspace_id, updated_at desc)`. AI-generated revision notes land here, flagged `ai_generated`.

## 4. Tables — documents & retrieval

### `documents`
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| workspace_id | uuid FK | |
| course_id | uuid null | composite FK `(course_id, workspace_id)` |
| uploaded_by | uuid FK profiles | |
| title | text | default = filename without extension |
| category | text | e.g. `lecture`, `past_paper`, `assignment`, `reading`, `other` |
| original_filename | text | display only, never used as a storage path |
| mime_type | text | from magic-byte sniffing, not the browser |
| size_bytes | bigint | check ≤ plan limit (MVP 50 MB) |
| sha256 | text | dedupe within a workspace: `unique (workspace_id, sha256) where deleted_at is null` |
| storage_path | text | `{workspace_id}/{id}/original`, set by the server |
| page_count | int null | |
| status | enum `document_status` | `pending_upload \| uploaded \| processing \| ready \| needs_ocr \| failed` |
| error_code | text null | safe, user-facing code; details go to logs |
| exam_year | smallint null | for past papers |
| deleted_at | timestamptz null | |
| created_at / updated_at | | index `(workspace_id, course_id, created_at desc)` |

### `document_chunks`
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| document_id | uuid FK `on delete cascade` | |
| workspace_id | uuid | denormalised; composite FK `(document_id, workspace_id)` |
| chunk_index | int | `unique (document_id, chunk_index)` |
| page_start / page_end | int | 1-based. Slide number for PPTX. Null for TXT/DOCX (DOCX uses `heading_path`) |
| heading_path | text null | e.g. "Week 3 › Normalisation" |
| content | text | |
| token_count | int | |
| tsv | tsvector | `generated always as (to_tsvector('english', coalesce(heading_path,'') ‖ ' ' ‖ content)) stored`; **GIN index** |
| embedding | halfvec(1024) null | **M6+ only**; HNSW index `(embedding halfvec_cosine_ops)` |
| embedding_model | text null | re-embed when the model changes |

**[OPEN]** FTS language config: `'english'` stems English. Swahili material would need `'simple'`. Option: store a `lang` per document and choose the config accordingly.

### `jobs` (internal queue)
`id, kind enum extract|embed|purge_document|purge_workspace|export_account, workspace_id null, payload jsonb, status queued|running|done|failed, attempts, run_after, locked_at, locked_by, last_error, created_at`.
- The worker claims jobs with `update … where id = (select id … for update skip locked limit 1)`.
- **RLS: no policies for `authenticated`.** Only the service role can see or modify jobs.

## 5. Tables — AI, context, usage, audit

### `conversations`
`id, workspace_id, user_id, title, context_mode enum workspace|personal|connected (default workspace), model_id, created_at, updated_at`. Index `(workspace_id, user_id, updated_at desc)`.

### `context_grants` (CONNECTED mode)
| Column | Notes |
|---|---|
| id, conversation_id, workspace_id (home), granted_workspace_id, granted_by, created_at, revoked_at | |
| | Insert is allowed only if `granted_by` is a member of **both** workspaces (checked in RLS `with check` and in the server). Retrieval reads only non-revoked grants. |

### `personal_memories` (PERSONAL mode)
`id, user_id, category, title, content, share_with_ai bool default false, created_at, updated_at`. **Not workspace-scoped**: owner-only RLS. Only rows with `share_with_ai = true` can ever enter a prompt. The concept is carried over from the Android `MemoryEntity` **[FACT]**.

### `messages`
| Column | Notes |
|---|---|
| id, conversation_id, workspace_id (denormalised, composite FK) | |
| role | enum `user \| assistant \| system_note` |
| content | text (rendered as Markdown with sanitisation, never raw HTML) |
| status | `complete \| streaming \| error \| refused` |
| provider, model_id | as actually served |
| grounding | enum `documents \| general \| mixed \| none`. Shown in the UI as a badge |
| input_tokens, output_tokens, cache_read_tokens | |
| created_at | index `(conversation_id, created_at)` |

### `message_citations`
`id, message_id, workspace_id, document_id, chunk_id, page_start, page_end, cited_text (≤ 1,000 chars)`.
Created **only** from provider-returned citation objects mapped back to real chunk ids, never parsed from free text. See `AI_ARCHITECTURE.md` §5.

### `usage_records`
`id, user_id, workspace_id null, conversation_id null, provider, model_id, operation enum chat|title|embed|extract|generate_cards|generate_quiz|…, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, cost_usd_micros bigint, request_id text, created_at`.
- Index `(user_id, created_at)` for the monthly budget sum.
- Written by the server (user cannot insert). The user can read their own rows.

### `audit_events`
`id bigint identity, actor_id null, workspace_id null, action text (e.g. workspace.delete, grant.create, document.download, account.export), target_type, target_id, metadata jsonb (no secrets, no document content), ip_hash, user_agent_hash, created_at`.
- **Append-only:** no update or delete policies. Inserted only by server code. The user can read their own events.

## 6. Tables — University workspace

| Table | Key columns |
|---|---|
| `academic_terms` | id, workspace_id, name ("Year 3 Semester 1"), starts_on, ends_on, is_current |
| `courses` | id, workspace_id, term_id null, code ("CS 301"), title, lecturer, credits numeric, color, archived_at · `unique(id, workspace_id)` |
| `assessments` | id, workspace_id, course_id, kind enum assignment\|test\|exam\|project\|quiz, title, due_at, weight_pct, score, max_score, status enum upcoming\|submitted\|graded, notes |
| `flashcard_decks` | id, workspace_id, course_id null, title, source_document_ids uuid[] |
| `flashcards` | id, workspace_id, deck_id, front, back, source_chunk_id null, **SRS state**: due_at, interval_days, ease, reps, lapses (SM-2 for MVP; FSRS later) |
| `flashcard_reviews` | id, workspace_id, card_id, rating 1–4, reviewed_at, elapsed_ms |
| `quizzes` | id, workspace_id, course_id null, title, source_chunk_ids uuid[], created_by_ai bool |
| `quiz_questions` | id, workspace_id, quiz_id, kind mcq\|short, prompt, options jsonb, answer, explanation, source_chunk_id null |
| `quiz_attempts` | id, workspace_id, quiz_id, user_id, answers jsonb, score, started_at, finished_at |
| `study_plan_items` | id, workspace_id, course_id null, assessment_id null, title, scheduled_for date, duration_min, status planned\|done\|skipped |

Progress views (no tables): per-course average quiz score, cards due, assessments upcoming, hours studied (from plan items marked done).

## 7. Deferred (designed, not created in MVP)

- **`subscriptions` / `plans` / `entitlements`** (Phase 6): plan limits are read through one function `entitlement(user_id, key)`. The MVP version of that function returns constants.
- **`integrations`** (Phase 7): `id, workspace_id, provider, status, scopes text[], secret_ref` → secret stored in Supabase Vault, never in a plain column.
- **`ai_credentials`** (bring-your-own-key, Phase 6): encrypted via Supabase Vault, decrypted only server-side.

## 8. Authorization strategy (RLS)

### Helper functions
```sql
-- STABLE + SECURITY DEFINER with pinned search_path, so policies can call it
-- without recursive RLS on workspace_members.
create function app.is_member(ws uuid, min_role workspace_role default 'viewer')
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.workspace_members m
    join public.workspaces w on w.id = m.workspace_id and w.deleted_at is null
    where m.workspace_id = ws
      and m.user_id = (select auth.uid())
      and m.role >= min_role          -- enum order: viewer < editor < owner
  );
$$;
```

### Policy pattern (every workspace-owned table)
```sql
alter table public.tasks enable row level security;
create policy tasks_select on public.tasks for select to authenticated
  using ( app.is_member(workspace_id) );
create policy tasks_write  on public.tasks for insert to authenticated
  with check ( app.is_member(workspace_id, 'editor') );
-- update: using + with check (so workspace_id can't be changed to another workspace)
-- delete: is_member(workspace_id, 'editor')
```

| Table class | Select | Insert/Update/Delete |
|---|---|---|
| Workspace-owned (tasks, documents, chunks, notes, university tables) | member | editor (chunks: **service role only**) |
| `workspaces` | member | insert: `owner_id = auth.uid()`; update/delete: owner |
| `workspace_members` | own rows + members of the same workspace | owner only (no UI in MVP) |
| `conversations`, `messages` | member **and** `user_id = auth.uid()` (chats are private even inside shared workspaces) | messages inserted by the server only |
| `profiles`, `personal_memories` | `id/user_id = auth.uid()` | same |
| `usage_records`, `audit_events` | own rows | server only (no insert policy for `authenticated`) |
| `jobs` | none | service role only |
| Storage `documents` bucket | `app.is_member((storage.foldername(name))[1]::uuid)` | uploads only via signed upload URL issued by the server |

### Indexes that support RLS
Every RLS-filtered column is indexed: `workspace_id` on every table, `workspace_members(user_id)`, `(workspace_id, user_id)` on conversations. Policies wrap `auth.uid()` as `(select auth.uid())` so Postgres evaluates it once per query, not per row (Supabase performance guidance).

### Defence in depth
RLS is the **second** line. Server code also calls `requireWorkspaceAccess()` and passes explicit `workspace_id` filters. The worker (service role, bypasses RLS) takes `workspace_id` only from the job row and asserts that it matches the document row before processing.

## 9. Migration policy
- Migrations live in `web/supabase/migrations/` and are applied in order. They are never edited after being applied to a shared environment.
- Any migration that changes or deletes existing data requires **founder approval + a fresh backup** first.
- Every new table ships with RLS enabled, its policies and pgTAP tests in the same PR. CI fails if any `public` table has RLS disabled.

---

## M2 — as implemented (2026-11-10)
Migration: `web/supabase/migrations/20261110045331_m2_workspaces_tasks.sql`. This section supersedes §3–§5 where they differ.

| Table | Key columns | Notes |
|---|---|---|
| `workspaces` | id, owner_id → profiles, name (1–60), description (≤500), starter (`personal\|school\|university\|teaching\|business\|blank`), starter_version, icon, color (muted palette), status (`active\|archived`), archived_at, deleted_at, timestamps | Max 50 live workspaces per owner. `owner_id` and `starter` are immutable |
| `workspace_members` | (workspace_id, user_id) PK, role `viewer<editor<owner` | Owner row created by trigger. **No user writes in M2** (no self-joining) |
| `workspace_lists` | id, workspace_id, name (1–40), position; `unique(id, workspace_id)` | Max 30 per workspace. Replaces fixed "modules" (D-019) |
| `tasks` | id, workspace_id, list_id, title (1–300), notes (≤5000), due_date, due_time, remind_at (stored only, D-020), priority `low\|normal\|high`, status `todo\|done`, completed_at, created_by (from the session), timestamps | Composite FK `(list_id, workspace_id)` → a list in the same workspace only. `on delete set null (list_id)` |
| `audit_events` | id, actor_id, workspace_id (no FK), action, target_type, target_id, metadata, created_at | Append-only; written by triggers (create, rename, archive, unarchive, move_to_bin, restore, delete_permanently) |

**Functions:**
- `app.is_member(ws, min_role)` and `app.can_write(ws)`: SECURITY DEFINER, empty `search_path`. `can_write` additionally requires the workspace to be **active** and not deleted.
- `public.create_workspace(...)`: SECURITY INVOKER (RLS applies). Creates the workspace and its lists atomically.

**RLS summary:**

| Table | Select | Insert | Update | Delete |
|---|---|---|---|---|
| workspaces | member, or owner (to see own deleted ones) | `owner_id = auth.uid()` | owner | owner, only if in the bin |
| workspace_members | own rows / members of the same workspace | — | — | — |
| workspace_lists | member | can_write | can_write | can_write |
| tasks | member | can_write | can_write (old **and** new workspace) | can_write |
| audit_events | own (`actor_id`) | — | — | — |

Column grants stop users writing `owner_id`, `starter`, `created_by`, `completed_at` or audit fields.

**Tests:** `web/supabase/tests/database/workspaces_rls.test.sql` (51 assertions), including a guard that **every** `public` table has RLS enabled.

---

## M3 — Unified activities, as implemented (2026-11-10)
Migration: `web/supabase/migrations/20261110060214_m3_activities.sql`. The M2 `tasks` table was **renamed and evolved in place** into `activities`: no duplicate structure, existing rows kept.

| Column | Notes |
|---|---|
| id, workspace_id (**nullable** = personal), list_id, owner_id → profiles **on delete cascade** | owner_id always from the session (trigger); immutable |
| type `task\|reminder\|event\|deadline\|goal` | |
| title (1–300), notes (≤5000) | |
| activity_date, start_time, end_time, time_zone | Wall-clock date/times in `time_zone` (the creator's profile zone). Shown in the viewer's zone |
| status `todo\|in_progress\|done\|cancelled`, completed_at | completed_at maintained by trigger |
| priority `low\|normal\|high\|urgent` | |
| repeat `none\|daily\|weekdays\|weekly\|monthly\|yearly`, repeat_until, completed_count, last_completed_at | A repeating activity is **one row** that moves to its next date when completed |
| remind_at (instant), reminder_state `none\|scheduled\|delivered\|dismissed`, reminder_delivered_at, reminder_dismissed_at | State machine in the trigger. A changed time is rescheduled |
| created_at, updated_at | |

**Constraints:**
- the end time is after the start time
- a time needs a date
- a repeat needs a date
- `repeat_until` is on or after the date
- a personal activity can't use a list
- `remind_at` and `reminder_state` must be consistent
- the timezone must be a valid IANA zone (trigger)

**Functions** (all SECURITY INVOKER except the trigger):
- `next_occurrence(date, rule)`
- `complete_activity(id)`: atomic; repeating activities move past today and their reminder moves with them
- `claim_due_reminders()`: marks due reminders delivered **exactly once**, even with concurrent callers

**RLS:**

| | Select | Insert / Update / Delete |
|---|---|---|
| Personal (`workspace_id is null`) | owner | owner |
| Workspace | `app.is_member` | `app.can_write` (editor/owner, active workspace) |

Column grants exclude `owner_id`, the timestamps and the delivery times.

**M2 defect fixed here:** `tasks.created_by … on delete set null` collided with the integrity trigger, so **deleting a user who had created tasks failed**. Ownership is now `owner_id … on delete cascade`. A regression test and the end-to-end cleanup assert that deletion succeeds.

**Tests:** `web/supabase/tests/database/activities_rls.test.sql` (47 assertions), covering personal vs workspace, two users plus a viewer, recurrence, reminders and account deletion.
