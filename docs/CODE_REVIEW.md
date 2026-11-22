# NIGHTFALL web — Code Review (2026-11-18)

> **For the AI reading this:** this is a code review of the NIGHTFALL web app, written so you can act on it.
> Read the Context and Rules sections first, then work through the findings in priority order.

## Context

- **Repo:** `~/nightfall` (git, branch `main`, no remote). Web app in `web/`; the Android app at the repo root is **frozen — do not touch it**.
- **Stack:** Next.js 16.4.6 (App Router, Cache Components, `proxy.ts`), React 19, TypeScript strict, Tailwind v4, Supabase (local Docker stack: Postgres 17, Auth, Mailpit). UI in English + Kiswahili (`src/i18n/en.ts`, `sw.ts`, parity-tested).
- **Built:** M0 Foundation, M1 Identity (invite-only auth, profiles), M2 Workspaces/Tasks, M3 My Day & unified activities (task, reminder, event, deadline, goal; repeats; schedule; in-app reminder bell). Last commit `e7f0215`, 2026-11-10.
- **Project docs:** `docs/CHANGELOG.md`, `docs/ISSUES.md` (known/accepted issues I-1…I-31 — these findings are NOT in it), `docs/DECISION_LOG.md`, `docs/DEVELOPMENT_ROADMAP.md`, `docs/SECURITY_REQUIREMENTS.md`, `docs/UX_PRINCIPLES.md`.
- **Health today:** `cd web && npm run check` passes (typecheck, ESLint 0 warnings, 83/83 unit tests, production build, secret scan). DB tests (`supabase/tests/database/*.test.sql`, 129 pgTAP) and 54 end-to-end tests need `npm run db:start` (Docker) and were last green on 2026-11-10.

## Rules for fixing

1. Schema changes go in a **new** migration in `web/supabase/migrations/` — never edit an existing migration. Verify with `supabase db reset` and `supabase db diff` (should be empty after).
2. Every fix gets a test: pgTAP for SQL/RLS, Vitest for `src/lib`, an integration test for flows.
3. Run `npm run check` and the pgTAP + E2E suites before calling a fix done.
4. Update `docs/CHANGELOG.md` and `docs/ISSUES.md` when done. Don't commit or push without the owner's approval.
5. Keep UI text in both `en.ts` and `sw.ts`; no developer jargon in UI strings (a unit test enforces this).

## Summary

No High-severity defects. No cross-user data leak, no RLS bypass, nothing cached across users. **6 Medium, 8 Low.** All findings below were confirmed by reading the code; the redirect and parser items were also reproduced with scripts.

| # | Severity | Area | Finding |
|---|---|---|---|
| 1 | Medium | Security | Open redirect after login via a TAB character in `next` |
| 2 | Medium | DB | `complete_activity` has no row lock: concurrent calls shift the reminder twice |
| 3 | Medium | UI | Repeating activity can be completed several times by repeat taps |
| 4 | Medium | Logic | Edit form "Done" permanently ends a repeating series |
| 5 | Medium | Parser | Kiswahili "saa 3:00 asubuhi" parsed as 03:00 instead of 09:00 |
| 6 | Medium | DB | Reminders not scoped to owner; stuck reminders after archive |
| 7 | Low | DB | Clients can write server-managed activity columns |
| 8 | Low | DB | Workspace/list limits bypassable (bin + race) |
| 9 | Low | Parser | Everyday words read as weekdays ("sun cream", "Sat exam") |
| 10 | Low | DB | Repeating reminders drift 1h across DST |
| 11 | Low | Parser | "25pm" accepted, "remind me to" → title "To" |
| 12 | Low | UI | Changing a reminder to another type drops its reminder time |
| 13 | Low | UI | Reminder bell: in-flight poll can resurrect a dismissed item |
| 14 | Low | i18n/UX | "Completed 1 times"; English-only page titles; 23:xx default reminder already late |

---

## Medium

### 1. Open redirect after login via a TAB character
- **Where:** `web/src/lib/auth-routes.ts:25-30` (`safeNextPath`). Used by `loginAction` (`src/server/actions/auth.ts:47`), the login page, and `deleteActivityAction`'s `back` field (`src/server/actions/activities.ts:144`).
- **Problem:** The guard blocks `//`, `/\` and CR/LF but not TAB. Browsers strip tabs before resolving: `new URL("/\t/evil.com", base).href === "http://evil.com/"` (verified in node).
- **Scenario:** `https://app/login?next=/%09/evil.com` → user signs in → lands on evil.com (e.g. a fake "re-enter password" page).
- **Fix:** Resolve and compare the origin:
  ```ts
  const u = new URL(next, "http://x");
  if (u.origin !== "http://x") return fallback;
  return u.pathname + u.search + u.hash;
  ```
  Also reject `/[\u0000-\u001f\u007f]/`.
- **Test:** unit tests for `/\t/evil.com`, `/%09/evil.com` (decoded), `/\n/evil.com`, `//evil.com`, `https://evil.com` → all return fallback.

### 2. `complete_activity` race shifts the reminder twice
- **Where:** `web/supabase/migrations/20261110060214_m3_activities.sql:179-204`.
- **Problem:** The row is read with a plain `SELECT` (no lock) and then updated. With two overlapping calls (double-click, two tabs, bell + row), the second `UPDATE` re-evaluates on the already-updated row, so `remind_at` moves twice while `activity_date` moves once. `completed_count` also goes up by 2.
- **Fix (new migration):** `select * into a from public.activities where id = p_id for update;`
- **Test:** pgTAP: calling twice in sequence keeps `remind_at - activity_date` constant. Ideally also a concurrency test with two connections.

### 3. Repeating activity completed several times by repeat taps
- **Where:** `web/src/components/activities/activity-row.tsx:51-65` (toggle) and `:72` (`disabled={!item.canWrite}`). My Day's "Done today" section is in `src/app/(app)/page.tsx` (~line 105).
- **Problem:** For repeating items there is no optimistic state and the button stays enabled while the transition is pending. Each tap calls `complete_activity`. In "Done today" a repeating item shows as **unticked** (its status is back to `todo`), so tapping it to "undo" completes the next occurrence instead.
- **Scenario:** Daily "Take medicine" is done → it appears in Done today, unticked → the user taps it → it moves to the day after tomorrow, count 2.
- **Fix:** `disabled={!item.canWrite || isPending}`. In Done today, render repeating rows as done (e.g. a `forceDone` prop) or without a checkbox.

### 4. Edit form "Done" ends a repeating series
- **Where:** `web/src/server/actions/activities.ts:~102` (`updateActivityAction` writes `status: v.status`); `src/components/activities/activity-edit-form.tsx:101-104`.
- **Problem:** This bypasses `complete_activity`. A weekly item saved with status Done becomes permanently `done`: no next occurrence, no count.
- **Fix:** If `v.status === "done"`, the stored status isn't done, and `repeat !== "none"`: save the other fields with the old status, then call `rpc("complete_activity", { p_id })`.

### 5. Kiswahili time "saa N:MM" read as international time
- **Where:** `web/src/lib/quick-add.ts:45` (`TIME_RE`, the second alternative `(?:at\s+|saa\s+)?([01]?\d|2[0-3]):([0-5]\d)`).
- **Problem:** "Mkutano kesho saa 3:00 asubuhi" gives time 03:00 and title "Mkutano asubuhi". In Swahili time-telling, saa 3 asubuhi = 09:00. Swahili users' reminders end up 6 hours off.
- **Fix:** When `saa` precedes an hour ≤ 12, convert from Swahili time (add 6, mod 12) and use asubuhi/mchana/jioni/usiku to place it in the day; strip the period word from the title. Minimal safe alternative: only accept `saa HH:MM` when HH ≥ 13 (unambiguous), and otherwise don't parse a time.
- **Note:** This is a product decision (Swahili vs international clock). Confirm with the owner; `docs/CHANGELOG.md` currently advertises "saa 14:00".

### 6. Reminders not scoped to owner; stuck after archive
- **Where:** `claim_due_reminders` (m3 migration `:219-232`), `getReminderInbox` (`web/src/server/activities.ts:244-252`), `dismissReminderAction` (`src/server/actions/activities.ts:~163`).
- **Problem now:** If a reminder was delivered and the workspace is then archived, it stays in the bell forever. The inbox doesn't filter archived workspaces, and dismiss needs `can_write`, so it updates 0 rows silently.
- **Problem once sharing exists (I-22):** Any editor's tab claims every member's reminders, so the pop-up goes to whoever polls first. Viewers see others' reminders and can't dismiss them. One member's dismiss hides the reminder for everyone.
- **Fix:** Add `owner_id = (select auth.uid())` to the claim, the inbox query and dismiss. Exclude archived and deleted workspaces from the inbox. Treat a 0-row dismiss as an error.

## Low

7. **Server-managed columns writable** — m3 `:247-250` grants UPDATE on `reminder_state`, `completed_count`, `last_completed_at`. Via PostgREST, a user can fake counts or set `delivered → scheduled` so a reminder fires again. Fix: revoke those three columns; allow only `delivered → dismissed` via the trigger or a `dismiss_reminder` RPC.
8. **Limits bypassable** — m2 migration `:167`. The 50-workspace limit counts only `deleted_at is null` (so delete-and-create is unbounded), and the check is count-then-insert (racy). The 30-list limit at `:239` has the same race. Fix: count binned rows too; `pg_advisory_xact_lock(hashtext(owner_id::text))` before counting.
9. **Weekday false positives** — `web/src/lib/quick-add.ts:23` maps `sun`, `sat`, `wed` etc. "Buy sun cream" → due Sunday, title "Buy cream". This is worse than I-23 (everyday words, not product names). Fix: drop bare `sun`/`sat`/`wed`, or require "on"/"next" before abbreviations.
10. **DST drift** — m3 `:200`: `remind_at + n * interval '1 day'` is computed in UTC, so a daily 09:00 London reminder fires at 10:00 after the clocks change. Fix: `((remind_at at time zone a.time_zone) + n * interval '1 day') at time zone a.time_zone`. Doesn't affect Africa/Dar_es_Salaam.
11. **Parser edge cases** — `quick-add.ts:45` and nearby: "Call 25pm" → 13:00 (no range check; reject hour > 12 with am/pm). "Meeting 2:30" → 02:30 (consider 1–6 → pm or ask). "remind me to" alone → title "To".
12. **Type change drops reminder** — `src/app/(app)/activities/[id]/page.tsx:~117` passes `remindAt` as "" for reminder-type items, so switching the type to Task and saving sets `remind_at = null`. Fix: pass `utcToZonedLocal(item.remindAt, item.timeZone)` for every type.
13. **Bell race** — `src/components/activities/reminder-bell.tsx`: a poll already in flight when the user dismisses can bring the item back for up to 60 s. Fix: ignore poll responses that started before the last action (request counter).
14. **Small i18n/UX** — `en.ts:153` "Completed {n} times" gives "Completed 1 times" (add a singular form in en and sw). Page `<title>` metadata is English-only. `quick-add.tsx:~70` default reminder `Math.min(hour+1, 23)` is already late at 23:xx.

## Checked and fine (don't "fix")

- RLS helpers `app.is_member` / `app.can_write`: SECURITY DEFINER with empty `search_path`, identity only from `auth.uid()`. Anon revoked everywhere. A composite FK `(list_id, workspace_id)` blocks cross-workspace links.
- Owner/creator always come from the session, never the client. Triggers block changes to ids, owners and timestamps.
- Email-link tokens are exchanged only on an explicit POST (protects against link scanners). Foreign or unknown ids get the same "not found".
- No `"use cache"` anywhere. Per-request `cache()` plus `connection()` keeps pages dynamic, so nothing is shared across users.
- Recurrence in TypeScript and SQL behaves the same (month-end clamp, Feb 29, weekdays, Dec→Jan). Mon–Sun weeks, overdue/today buckets and due labels are computed in the profile timezone.

## Suggested order of work

1. #1 (redirect), then #2 and #3 together (double completion), then #4.
2. #6 + #7 together in one migration (reminder ownership and column grants), with pgTAP tests.
3. #5 after the owner decides on Swahili-time handling; #9 and #11 in the same parser pass, with Vitest cases.
4. Remaining Lows as time allows.
