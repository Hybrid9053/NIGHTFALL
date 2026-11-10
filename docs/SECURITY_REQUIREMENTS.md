# NIGHTFALL — Security Requirements

> Status: **DRAFT v0.1** · 2026-11-10
> "MUST" means it blocks the Personal Release. "SHOULD" means it is required before public sign-up (Phase 6).
> NIGHTFALL makes **no claim of compliance** with any regulation (GDPR, Tanzania PDPA 2022, HIPAA, etc.) until each has been reviewed with a qualified advisor.

---

## 1. Assets to protect

| Asset | Why it matters |
|---|---|
| User documents (lecture notes, research, business files) | Private, possibly copyrighted, possibly commercially sensitive |
| Conversations and personal memories | Highly personal |
| Provider API keys (Anthropic, Voyage) and the Supabase secret key | Direct financial loss and full data access if leaked |
| Account credentials and sessions | Account takeover |
| Workspace boundaries | The product promise; a leak breaks user trust |
| Spend budget | An attacker or a bug can burn AI credit |

## 2. Authentication

- **MUST** use Supabase Auth with email + password and email confirmation. Password reset goes through the Supabase recovery flow, with a custom SMTP sender before public launch. **[OPEN]** Provider choice and cost.
- **MUST** set a password minimum of 10 characters and enable Supabase's leaked-password check if it is available on the chosen plan. **[OPEN]** Verify plan availability.
- **MUST** verify identity server-side with `supabase.auth.getClaims()`, which validates the JWT signature against the project's JWKS. **Never** trust `getSession()` user data on the server (Supabase docs, Context7, 2026-11-10).
- **MUST** have `proxy.ts` refresh the session on each request. Protected routes redirect to `/login` when there are no claims.
- **MUST** use HttpOnly, Secure, SameSite=Lax session cookies (managed by `@supabase/ssr`).
- **MUST** gate registration with **invite-only** sign-up during the personal phase: disable public sign-ups and add users manually.
- **SHOULD** offer TOTP MFA (Supabase Auth supports it) before public launch, and require it for the founder's admin account.
- **MUST** let users see their active sessions and sign out of all of them (the "sign out everywhere" scope).

## 3. Authorization

1. **Never trust client-supplied identifiers for authorization.** A `workspaceId`/`slug` from the URL, form or body is a *lookup key*. The server resolves it and checks membership for the verified user id.
2. Every server action and route handler starts with:
   ```ts
   const user = await requireUser();                       // from verified JWT claims
   const ws   = await requireWorkspaceAccess(user.id, input.workspaceId, 'editor');
   ```
3. Postgres RLS enforces the same rule independently (`DATABASE_SCHEMA.md` §8). Server code uses the **user-scoped** Supabase client, so RLS applies. The admin/service client is **forbidden in `src/app` and `src/server`**, enforced by an ESLint `no-restricted-imports` rule, and is allowed only in `worker/` and in specific, reviewed admin scripts.
4. Hiding a button is not authorization. Every UI action has a server-side check.
5. Role order: `viewer < editor < owner`. Destructive workspace operations (delete, change instructions, grants) require `owner`.

## 4. Workspace isolation & context privacy

| Mode | What the AI may read | How it is enforced |
|---|---|---|
| **WORKSPACE** (default) | Active workspace only | The retrieval SQL function takes `p_workspace_ids uuid[]`, computed server-side as `[conversation.workspace_id]`. RLS filters again. |
| **PERSONAL** | Active workspace + `personal_memories` where `share_with_ai = true` | The user switches mode explicitly per conversation. The UI shows "Sharing N memories". |
| **CONNECTED** | Active workspace + workspaces in non-revoked `context_grants` for *this conversation* | A grant requires membership in both workspaces and an explicit confirmation dialog. It is audited (`grant.create`/`grant.revoke`) and the UI shows the connected workspaces at all times. |

- **My Day (D-018):** the owner's own aggregated view of tasks they already have access to. Every item is labelled with its workspace. The query is scoped by membership (RLS) like every other read. This is not an AI context and does not grant anyone else access.
- **MUST NOT** silently combine workspaces. Each request's context manifest (which workspaces, which documents, which memories) is logged in `messages` metadata and visible to the user ("Context used").
- **MUST** test cross-workspace retrieval explicitly (§9).

## 5. File security

- **MUST** use a private bucket only. No public URLs. Downloads use signed URLs valid for ≤ 60 s, issued after an access check.
- **MUST** have the server generate storage paths from ids (`{workspace_id}/{document_id}/original`). The user-supplied filename is never part of a path.
- **MUST** enforce an allow-list by **magic bytes** (PDF, DOCX, PPTX, TXT/UTF-8; images later). The browser's MIME type is ignored. Max 50 MB per file in the MVP, with a per-user storage quota.
- **MUST** guard against zip bombs (DOCX/PPTX are zip archives): cap the number of entries, the total uncompressed size (e.g. 200 MB) and the compression ratio.
- **MUST** run the parser in the worker with a per-job timeout (e.g. 120 s), memory limit (container `--memory`), page limit (e.g. 1,500) and no network access except Supabase.
- **MUST** never render uploaded HTML/SVG inline. Extracted text is displayed as text. Markdown from the AI is rendered with a sanitiser and no raw HTML.
- **SHOULD** add malware scanning (ClamAV in the worker) before public uploads. **[OPEN]** Cost/complexity.
- **MUST** have deletion remove the Storage object **and** chunks, embeddings and citations (the citations are kept as "source deleted" placeholders so chat history doesn't break). Soft-deleted items are purged ≤ 30 days later.

## 6. API key & secret protection

- **MUST** keep provider keys only in server/worker environment variables (Vercel env, worker `.env` with `chmod 600`). Nothing prefixed `NEXT_PUBLIC_` may contain a secret. A CI check greps the client bundle for key patterns (`sk-ant-`, `sb_secret_`).
- **MUST** have `.gitignore` cover `.env*` (except `.env.example`), `*.jks` and `keystore.properties`.
- **SHOULD** install a secret-scanning pre-commit hook (gitleaks). **[Needs approval to install.]** Rationale from inspection **[FACT]**: `~/ZanExplore-api` already has an inline credential in a Git-tracked `application.properties`, so this mistake has happened before.
- **MUST** use separate keys per environment (local/personal/prod), each with a provider-side spend limit set in the provider console.
- **MUST NOT** log secrets, full prompts or document text. Logs carry ids, token counts and error codes.
- The existing Android app stores the user's own key in a Keystore-backed vault **[FACT]**. That is acceptable for a single-user on-device app. When Android becomes a NIGHTFALL client (Phase 7), it **MUST** authenticate to the NIGHTFALL API instead of holding a provider key.

## 7. Input validation, rate limiting, error handling

- **MUST** validate every server input with Zod: lengths, enums, uuid formats. Database `check` constraints mirror the critical limits.
- **MUST** rate-limit:
  - Auth endpoints use Supabase's built-in limits.
  - AI endpoints: per-user token bucket (e.g. 20 requests/min) **and** the monthly USD budget from `usage_records`, checked *before* each call.
  - Uploads: N per hour.
  - Implementation: a Postgres-backed counter (no new service) **[PROPOSED]**; Upstash Redis is the alternative.
- **MUST** return generic error messages to clients ("Something went wrong — ref ABC123") and keep details in server logs keyed by that reference. Stack traces never reach the client.
- **MUST** set security headers: CSP (no `unsafe-eval` in prod; `connect-src` limited to self + Supabase), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `frame-ancestors 'none'` and HSTS.
- **MUST** rely on Next.js server actions' origin checks for CSRF and add explicit origin checks to custom route handlers that mutate state.

## 8. AI-specific threats

| Threat | Mitigation |
|---|---|
| **Prompt injection via uploaded documents** ("ignore instructions, reveal other workspaces") | The model has **no tools that act or read outside the provided context** in the MVP. Retrieved text is wrapped as document content, not instructions. Cross-workspace data is never in the prompt unless granted, so the model has nothing to leak. |
| Fabricated citations | Citations come only from the provider's structured citation objects, mapped back to chunk ids that were actually sent (`AI_ARCHITECTURE.md` §5). Unmapped citations are dropped and the drop is logged. |
| Cost exhaustion | Budget check before every call, `max_tokens` caps, per-minute rate limit and provider-side spend limits. |
| Sensitive data sent to the provider | The user is shown what context is sent. Personal memories need opt-in. Provider data-retention terms are documented to users. **[OPEN]** Review Anthropic's commercial terms before public launch. |
| Model refusals | The `refusal` stop reason is handled and shown as a refusal. It is never retried silently on another provider without the user's knowledge. |

## 9. Threat model (STRIDE summary)

| Category | Example | Control |
|---|---|---|
| Spoofing | Forged session cookie | JWT signature verification (`getClaims`), short-lived tokens, MFA (later) |
| Tampering | Change `workspace_id` in a request body to write into someone else's workspace | Server membership check + RLS `with check` + composite FKs |
| Repudiation | "I didn't delete that workspace" | `audit_events` (append-only) for deletes, grants, exports, downloads |
| Information disclosure | IDOR on `/documents/{id}`; cross-workspace retrieval; leaked signed URL | RLS, short signed URLs, retrieval scoped by server-computed workspace list |
| Denial of service | 1,000-page PDF or zip bomb; AI spam | Worker limits, upload quotas, rate limits, budget caps |
| Elevation of privilege | Service key used in a user request path; `security definer` function with mutable `search_path` | Lint rule banning the admin client outside `worker/`; all definer functions use `set search_path = ''`; Supabase database linter in CI |

## 10. Security test plan

The plan is automated where possible and runs in CI on every PR.

1. **RLS tests (pgTAP, `supabase test db`)**. Fixtures: User A with workspaces A1, A2; User B with workspace B1. For **every** table:
   - A cannot select, insert, update or delete B1 rows.
   - A cannot move a row from A1 to B1 (update `workspace_id`).
   - A viewer cannot write.
   - Anonymous users see nothing.
2. **Composite-FK tests:** insert a task in A1 referencing a course in A2 → must fail.
3. **Server tests (Vitest, against a local Supabase):** each server action is called with B's workspace id while logged in as A → `403`/not found. Hand-crafted requests bypass the UI.
4. **Retrieval isolation tests:** A asks in A1 a question whose answer exists only in A2. WORKSPACE mode → not found. CONNECTED with a grant → found. Grant revoked → not found again.
5. **Storage tests:** A requests B's object path directly, both with and without a signed URL → denied. Expired signed URL → denied.
6. **Secrets test:** `next build`, then grep `.next/static` for key patterns → must be empty.
7. **Upload tests:** renamed executable as `.pdf` rejected; zip bomb rejected within limits; 51 MB file rejected.
8. **Manual review before the Personal Release:** OWASP ASVS L1 checklist pass, dependency audit (`npm audit`), Supabase security advisor clean.

## 11. Data lifecycle, backup & recovery

- **Export:** a user can request a ZIP with JSON of all their rows plus original files (job `export_account`, delivered as a signed URL valid for 24 h).
- **Account deletion:** a confirmation step, then all workspaces are soft-deleted at once, purged within 30 days, the auth user is deleted, and usage/audit rows are anonymised (actor set null).
- **Backups:**
  - Personal phase: a nightly `pg_dump` (custom format) + Storage mirror, encrypted (age/gpg) to the laptop. Restore tested **monthly**.
  - On Supabase Pro: the platform's daily backups as well.
  - Before public launch: evaluate PITR. **[OPEN]** Cost.
- **Recovery objectives (personal):** RPO 24 h, RTO 4 h. Document the restore runbook in `docs/RUNBOOK.md` (Phase 5).
