# NIGHTFALL — AI Architecture

> Status: **DRAFT v0.1** · 2026-11-10
> Prices are from Anthropic's model table (cached 2026-10-06, via the Claude API skill) and docs.voyageai.com (fetched 2026-11-10). **Re-verify before any billing decision.**

---

## 1. Goals

1. Provider-independent core with **one** working provider first (Anthropic).
2. The AI answers from the user's material when it can and **says which kind of answer it is giving**: grounded in documents, general knowledge, or cannot verify.
3. Every token is attributed to a user, workspace, operation and cost. Hard budget caps.
4. No AI path can read data the user has not authorised for that conversation.

## 2. Provider abstraction [PROPOSED]

```ts
// src/server/ai/types.ts  (sketch, not code to ship)
interface AiProvider {
  id: 'anthropic' | 'openai' | 'google';
  streamChat(req: ChatRequest, signal: AbortSignal): AsyncIterable<ChatEvent>;
  complete(req: ChatRequest): Promise<ChatResult>;           // non-streaming jobs
  countTokens?(req: ChatRequest): Promise<number>;
}
type ChatRequest = {
  modelId: string; system: string; messages: Turn[];
  documents?: GroundingDoc[];    // retrieved chunks, provider maps to its citation format
  maxTokens: number; effort?: 'low'|'medium'|'high';
  structured?: JsonSchema;        // for flashcards/quizzes
};
type ChatEvent =
  | { type: 'text'; delta: string }
  | { type: 'citation'; docRef: string; citedText: string; location?: unknown }
  | { type: 'done'; stopReason: 'end'|'max_tokens'|'refusal'; usage: Usage; providerRequestId: string };
```

- The adapter normalises provider-specific features (Anthropic citations, refusals, cache usage) into `ChatEvent`. **Nothing outside `src/server/ai/providers/` imports a provider SDK.**
- `AnthropicProvider` uses the **official `@anthropic-ai/sdk`** (latest on npm: 1.7.0, 2026-11-10). No raw HTTP and no OpenAI-compatible shims.
- **Model registry** (server config, not database, for the MVP):

  | id | role | $/MTok in · out | Notes |
  |---|---|---|---|
  | `claude-opus-5-5` | default for tutoring/chat | 4.00 · 20.00 | 1M context; cache reads $0.20. Thinking is always on; control cost with `effort` (default `medium`, set explicitly) |
  | `claude-sonnet-5-5` | optional, cheaper | 2.00 · 10.00 | |
  | `claude-haiku-5-5` | optional: titles, classification | 0.10 · 0.50 | ≤ 100K-token prompts; $0.50 · $2.50 beyond |

  **[OPEN — founder decision]** Which model is the default for chat, and whether a cheaper model handles background jobs (titles, flashcard drafts). Section 7 shows the cost impact. The existing Android app already offers exactly these three models **[FACT]**.
- **Fallback:** for refusals, Anthropic's server-side refusal fallback (`fallbacks: "default"`, beta `server-side-fallback-2026-07-01`) on Opus/Sonnet 5.5. The Android app already uses this **[FACT]**. Cross-provider fallback is **not** automatic. It is designed for later and always visible to the user.

## 3. Request pipeline

```
POST /api/v1/chat  {conversationId, text}
 1. requireUser()                         → userId (verified JWT)
 2. load conversation (RLS) + requireWorkspaceAccess(userId, conv.workspace_id)
 3. rateLimit(userId) ; budget = monthlyCost(userId) < profile.cap  else 402-style error
 4. scope = contextScope(conv)            → workspaceIds[] (+ memories if PERSONAL)
 5. chunks = retrieve(text, scope)        → top-k chunks (server SQL fn, RLS-checked)
 6. prompt = build(system, workspace.ai_instructions, history window, chunks as documents)
 7. stream from provider → forward text deltas to the client
 8. on done: persist assistant message, map citations, usage_record(cost), audit if needed
```

## 4. Context management

**System prompt layers.** The order is fixed for prompt-cache stability:
1. NIGHTFALL base policy (static). It covers honesty rules and the grounding labels (below).
2. Workspace template instructions (static per template version).
3. Workspace `ai_instructions` (changes rarely).
4. *(cache breakpoint)*
5. Conversation history (append-only).
6. Retrieved documents for this turn + user question.

**Honesty contract** (in the base policy, tested by eval):
- When the answer uses the provided documents, it cites them.
- When it uses general knowledge, it says so ("General knowledge — not from your materials").
- When the documents don't contain the answer, it says "I couldn't find this in your [course] materials" before offering a general answer.
- It never claims to have read a document that is not in the provided context.

The server sets `messages.grounding` from the actual citations returned: `documents` if every claim block is cited, `mixed` if some are, `general` if none.

**History window.** The last N turns that fit a token budget (e.g. 30K tokens). Older turns are summarised into a per-conversation summary row (later). Server-side compaction is a possible alternative **[OPEN]**.

**Personal memories** (PERSONAL mode): only `share_with_ai = true` rows, max ~2K tokens. Listed in the UI.

## 5. Retrieval & citations

### Retrieval
- **M5 (FTS only):** `search_chunks(p_query text, p_workspace_ids uuid[], p_course_id uuid null, p_limit int)` is a `security invoker` SQL function, so RLS still applies. The server always computes `p_workspace_ids`; the client never supplies it. Ranking uses `ts_rank_cd` + recency/course boost. Top 8–12 chunks within a ~12K-token budget.
- **M6+ (hybrid, if the eval requires it):** add a vector search over `embedding` and merge with reciprocal rank fusion. The query embedding is computed server-side.
- **Course scoping:** in the University workspace, the user can restrict to one course or to "past papers only". This improves precision and reduces tokens.

### Citations — verifiable by construction
- Each retrieved chunk is sent to Claude as a separate `document` content block with `citations: {enabled: true}` and a title like `"CS301 Lecture 4.pdf — pp. 12–13"`.
- Claude's response contains structured `citations` (`document_index` + `cited_text` + location). The adapter maps `document_index` → the chunk id **we** sent → `document_id`, `page_start/page_end`, and stores a `message_citations` row.
- Citations that don't map to a sent chunk are dropped and logged, so a fabricated reference cannot reach the database.
- The UI renders `[1]` markers. Clicking one opens the in-app PDF viewer at that page, with `cited_text` highlighted when possible.
- **Constraint [FACT, from Claude API docs in skill]:** citations are incompatible with structured-output `output_config.format`. Chat (citations on) and generation jobs (structured output, citations off, with `source_chunk_id` set by our code) are therefore separate calls.
- **[OPEN]** Anthropic also offers search-result content blocks for RAG citations. Evaluate against the live docs at M6.

## 6. Generation features (University)

| Feature | Call shape | Grounding |
|---|---|---|
| Revision notes | Chunks from selected docs → Markdown notes with citations | Citations as in chat; saved to `notes` (`ai_generated`) |
| Flashcards | Structured output JSON `{front, back, source_ref}[]` from a chunk batch | Our code sets `source_chunk_id` (from the batch sent), not the model |
| Quizzes | Structured output `{prompt, options, answer, explanation, source_ref}` | Same; each answer key shows its source page |
| Study plan | Deterministic scheduler (code) from assessments + available hours. The AI only *suggests* edits | No AI needed for the core |
| Past papers | Tagging by `category=past_paper` + `exam_year`; "questions like this" via retrieval | Retrieval |

Long batch jobs (generating cards for a whole course) **[OPEN]** can use the Message Batches API at ~50% cost when latency doesn't matter.

## 7. Usage & cost management

- **Recording:** each provider response's `usage` (input, output, cache read/write tokens) × registry price → `usage_records.cost_usd_micros` (integer micro-dollars, no float drift).
- **Budget enforcement:** before each call, `sum(cost) this calendar month (user's timezone) + estimated max cost of this call (max_tokens × output price) ≤ cap`. At 80% the UI warns; at 100% calls are blocked until the user raises the cap.
- **Cost levers, in order:** prompt caching of the static prefix → smaller retrieved context → lower `effort` → cheaper model (founder's decision).
- **UI:** a Settings › Usage page with a month-to-date chart by workspace/operation.

### Estimated monthly AI cost — personal use (assumptions shown)

Assumptions: each chat turn ≈ 10K input tokens (system + history + ~6K retrieved text) and 700 output tokens. 30 days. Caching is ignored, so these are upper bounds. Thinking tokens bill as output and are **not** included; real output may be higher at higher effort.

| Turns/day | Opus 5.5 | Sonnet 5.5 | Haiku 5.5 |
|---|---|---|---|
| 10 | 3.0M in, 0.21M out → **≈ $16** | ≈ $8 | ≈ $0.40 |
| 30 | **≈ $48** | ≈ $24 | ≈ $1.20 |
| 60 | **≈ $96** | ≈ $48 | ≈ $2.40 |

Document jobs: embedding a 1-semester library (~3M tokens) with voyage-4-lite costs ≈ $0.06 and falls within the 200M free tokens. Generating flashcards for 300 pages (≈ 150K tokens in, 40K out) costs ≈ $1.40 on Opus 5.5.

**Conclusion:** at realistic personal volume (10–30 turns/day), AI costs **USD 8–50/month** depending on the model. This is the largest variable cost, and the reason the budget cap is a MUST.

## 8. Evaluation (required before the Personal Release)

- Build a 30-question eval set from the founder's real course documents: 20 answerable, 5 unanswerable, 5 cross-course.
- Score: answer correctness (founder-graded), citation validity (automated: does the cited page contain `cited_text`?), and honesty on the unanswerable questions.
- Re-run after any change to prompts, retrieval or models. Store the results in `docs/evals/`.

## 9. Future providers (Phase 6)

OpenAI and Gemini adapters implement the same `AiProvider`. Differences to normalise:
- Citation formats (neither returns Anthropic-style citations, so a quote-match verification step is needed).
- Token accounting.
- Refusal semantics.

The model registry gains a `provider` column in the database and per-user BYO keys (`ai_credentials` encrypted with Supabase Vault). No provider is added until the Anthropic path passes the §8 eval.
