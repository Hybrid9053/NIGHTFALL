# NIGHTFALL — Product Requirements

> Status: **DRAFT v0.1 — awaiting founder approval** · Written 2026-11-10
> Legend used in all blueprint docs: **[FACT]** verified during inspection · **[PROPOSED]** recommendation awaiting approval · **[OPEN]** unresolved question.

---

## 1. Vision

**ONE INTELLIGENCE. MULTIPLE WORKSPACES.**

NIGHTFALL is a personal intelligence platform. One person has one account and creates several independent **workspaces**, one for each responsibility (University, Development, Business, Research, Personal and others). Each workspace has its own documents, tasks, conversations, instructions and AI context. By default, nothing leaks between workspaces.

It is **not** a chatbot wrapper. The AI is one capability inside a structured environment of data the user owns: documents, courses, tasks and plans.

## 2. Target users

| Stage | User | Need |
|---|---|---|
| Goal A (now) | The founder: a university student, developer, entrepreneur and researcher in Zanzibar/Tanzania | One place for study materials, projects, business work and ideas, with an AI that answers from *their own* documents |
| Goal B (later) | Students and lecturers | Persistent course libraries, grounded tutoring, revision tools |
| Goal B (later) | Professionals with several roles (developer + founder + creator) | Separate, isolated contexts without separate accounts |

**[OPEN]** Primary market for Goal B (Tanzania/East Africa first vs. global) affects payments (mobile money vs. card), language (Swahili UI?), data-protection law and pricing.

## 3. Problems solved

1. **Study material is scattered** across WhatsApp groups, Google Drive, email and downloads. Students re-upload the same PDFs to general chatbots every session.
2. **General chatbots are not grounded.** They answer from general knowledge and rarely say which page of *your* lecture notes supports an answer.
3. **Roles bleed together.** A single chat history mixes coursework, client work and personal notes, which is a privacy problem as well as a usability one.
4. **Planning is disconnected from material.** Deadlines, revision schedules and the documents to revise live in different apps.

## 4. Core features (full product)

| Area | Capability |
|---|---|
| Identity | Register, login, logout, password recovery, profile, sessions, data export, account deletion |
| Workspaces | Create, rename, archive, delete, switch, appearance, templates, AI instructions per workspace |
| AI | Provider-independent chat, model selection, conversation history, workspace instructions, usage & cost tracking |
| Context modes | WORKSPACE (default, isolated) · PERSONAL (explicitly shared personal memories) · CONNECTED (user-selected workspaces, explicit grant) |
| Documents | Secure upload (PDF, DOCX, PPTX, TXT; images/OCR later), extraction, search, grounded Q&A with page citations, deletion |
| University workspace | Terms, courses, course libraries, assignments/exams, revision notes, flashcards (spaced repetition), quizzes, past papers, study plan, progress |
| Later | Template marketplace, custom workspace builder (natural language), more providers, billing, Android/desktop clients, integrations, collaboration |

## 5. MVP scope — "NIGHTFALL Personal" (Phases 2–5)

The MVP is complete when the founder uses it daily for university work. **In scope:**

1. Email/password auth, profile, sessions, password reset.
2. Workspaces: create, rename, archive, delete, switch, set AI instructions, choose the *University* or *Blank* template.
3. AI chat inside a workspace with one provider (Anthropic), streamed responses, saved history, per-message token/cost record, monthly spend cap.
4. University workspace:
   - Academic terms and courses
   - Course document library (PDF, DOCX, PPTX, TXT)
   - Text extraction with page numbers, full-text search
   - Grounded Q&A with verifiable page citations
   - Generated revision notes, flashcards with spaced repetition, and quizzes with attempt history
   - Assignments/exams with deadlines and grades
   - A simple study planner and progress view
5. Personal tasks inside any workspace.
6. Responsive web UI in the NIGHTFALL design language (desktop, tablet, phone browser).
7. Data export (JSON + original files) and full account deletion.

## 6. Non-goals for the MVP

- Billing, subscriptions and public sign-up (the code supports multiple users and isolation, but registration stays **invite-only** until Phase 6).
- Providers other than Anthropic (the abstraction exists, but only one adapter).
- The custom workspace builder and the template marketplace.
- OCR of scanned documents (planned for M4 stretch / Phase 6).
- Collaboration or shared workspaces (the schema allows it; no UI).
- Native mobile/desktop apps. The existing Android app is kept as a separate client; see `DECISION_LOG.md` D-002.
- Agentic actions: the AI does not send email, modify files or call external services. It reads and suggests; the user acts.
- Healthcare or any regulated-data workspace.
- Any claim of regulatory compliance.

## 7. Success metrics

| Metric | Target for Personal Release |
|---|---|
| Daily use | Founder uses NIGHTFALL on ≥ 5 days/week for 4 consecutive weeks |
| Library coverage | ≥ 1 full semester of course material uploaded and indexed |
| Grounding quality | On a 30-question self-made eval set from real course docs: ≥ 85% answers judged correct, 100% of citations point at a page that actually contains the cited text |
| Honesty | 0 fabricated citations; questions outside the documents are answered as "general knowledge" or "not found in your materials" |
| Isolation | 100% pass rate on cross-user/cross-workspace security tests (see `SECURITY_REQUIREMENTS.md` §9) |
| Cost | Personal AI spend ≤ the monthly cap set by founder (proposed default USD 20) |
| Performance | Time to first streamed token < 3 s (p50); document of 100 pages indexed < 2 min |

## 8. Design language (summary)

A full `DESIGN_SYSTEM.md` with tokens and component specs is the last Phase 1 deliverable. It is written after these docs are approved. The direction, carried over from the existing Android app's `Theme.kt` **[FACT]**, is:

| Token | Value | Use |
|---|---|---|
| `bg` | `#000000` | Page background |
| `surface` | `#101010` | Cards |
| `surface-raised` | `#181818` | Dialogs, menus |
| `hairline` | `#262626` | 1px borders, dividers |
| `silver` | `#C0C0C0` | Accent, focus rings, active nav |
| `platinum` | `#E5E5E5` | Primary text on dark |
| `text-soft` / `text-muted` | `#A6A6A6` / `#6E6E6E` | Secondary / tertiary text |
| `danger` | `#E08A84` | Errors and destructive actions (muted, not neon) |
| Silver sheen | gradient `#F4F4F4 → #B8B8B8 → #8E8E8E` | Primary button, logo only, used sparingly |

- **Typography:** Lato (already bundled in Android) or **[OPEN]** Inter/Geist for better UI legibility at small sizes. Thin/light weights for display text, regular/medium for UI text.
- **Shape and spacing:** 22px card radius, 14px small radius, 4px spacing scale, 20px base padding.
- **Motion:** 150–200 ms ease-out. Respects `prefers-reduced-motion`.
- **Accessibility:** WCAG 2.2 AA contrast. `text-muted` on black (#6E6E6E ≈ 4.0:1) **fails AA for body text** and may only be used for ≥ 18px text or decorative use.
- **States:** every component must define loading (skeleton, no spinner walls), empty, error (with a retry action) and disabled states.
