# NIGHTFALL — Product Requirements

> Status: **v0.2 — updated for the founder's product vision directive (2026-11-10)**
> Legend used in all blueprint docs: **[FACT]** verified during inspection · **[PROPOSED]** recommendation awaiting approval · **[OPEN]** unresolved question.

---

## 1. Vision

**ONE INTELLIGENCE. EVERYDAY SIMPLICITY. UNLIMITED POSSIBILITIES.**
*(Founder directive, 2026-11-10. It replaces the earlier "One intelligence. Multiple workspaces." framing; that framing remains the structure underneath.)*

NIGHTFALL helps **anyone** organise their life, work, knowledge and daily activities. A user needs **no IT knowledge**. If something requires reading a manual, it is a design bug.

> A powerful platform underneath. A simple experience on the surface. Build for humans first; technology comes second.

One person has **one account** and can create several independent **workspaces** (University, Teaching, Shop, Personal…). Each has its own tasks, notes, documents and AI context, isolated by default. **My Day** brings the person's own activities together in one simple daily view.

## 2. Target users

| Group | Example need |
|---|---|
| Secondary-school students | Homework, exams, revision |
| University students | Assignments, course materials, exams, research |
| Teachers and lecturers | Lesson plans, marking, class activities, schedules |
| Doctors and healthcare professionals | Organising professional activities. Clinical records **only after** a privacy/legal review (§6) |
| Shopkeepers and small-business owners | Daily tasks, suppliers, stock, payments |
| Entrepreneurs, freelancers, office workers | Projects, clients, meetings, deadlines |
| Content creators, developers, other professionals | Ideas, schedules, projects |
| Anyone | Organising everyday life |

**Stage A (now):** the founder uses it daily. **Stage B (later):** invited, then public users. The design target from day one is the *least technical* user above.

## 3. Problems solved

1. **Daily life is scattered:** tasks in notebooks, reminders in WhatsApp, deadlines in one's head. People don't see "what do I need to do today?" in one place.
2. **Productivity apps are too complicated** for ordinary people: too many settings, jargon and empty screens.
3. **Roles blend together.** Teaching, a side business and personal life end up in one list or one chat, which is confusing and a privacy problem.
4. **Study and work material is scattered,** and general chatbots aren't grounded in *your* documents.
5. **AI tools require "prompting skills".** Ordinary people want to say "remind me to submit my assignment tomorrow" and have it work.

## 4. Product pillars

These pillars must feel like **one product**, never separate modules.

| # | Pillar | What it means for the user |
|---|---|---|
| 1 | **My Day** | Opening NIGHTFALL shows what to do today: due and overdue tasks, upcoming deadlines, reminders, progress |
| 2 | **Workspaces** | Separate areas of life and work, each with tools that fit its purpose |
| 3 | **AI Assistant** | Natural-language help that knows the active workspace, asks before acting and never pretends |
| 4 | **Knowledge** | Notes, ideas, documents. "Your documents", not "knowledge repository" |
| 5 | **Projects and Tasks** | Add a task in seconds; due dates, reminders, priorities, done |
| 6 | **Learning and Growth** | Study tools: courses, flashcards, quizzes, study plans |
| 7 | **Integrations** | Connecting useful services, only with permission |

### Everyday activity requirements
- **My Day:** today's tasks, overdue items, upcoming deadlines (7 days), reminders, priorities and progress. Later also scheduled events and important updates.
- **Tasks:** quick add in ordinary language ("Pay rent tomorrow"), due date, reminder, priority, done/undone, organised by workspace and simple lists, upcoming and overdue views.
- **Notes and ideas:** quick capture of ideas, meeting, study and work notes.
- **Calendar and planning (architecture prepared):** daily schedules, weekly planning, important dates, recurring activities.
- **Progress:** what's done, what remains, what's coming.

### Intelligent workspace creation
- The user is asked **"What do you want to organise?"** and picks a familiar starting point (Personal, School, University, Teaching, Shop or business, Something else), optionally describing it in their own words.
- NIGHTFALL proposes a name, lists and sensible defaults. **The user reviews and approves before anything is created** and can change everything later.
- With the AI assistant (later milestone), the user's own description produces a tailored proposal. It goes through the same review-and-approve step.
- No assumption that every teacher, doctor or shopkeeper works the same way: everything proposed is editable.

### AI principles (summary; details in `AI_ARCHITECTURE.md`)
Natural language. Always shows the active workspace. Never silently combines workspaces. Asks before consequential actions. Never claims success on failure. Explains simply. Cites sources from user documents. **Every core feature also works without AI.** AI never replaces professional judgement (medical, legal, educational, high-stakes).

## 5. MVP scope — "NIGHTFALL Personal"

The MVP is complete when the founder uses it daily, and a non-technical person can complete the core flows without help.

1. ✅ Accounts (M1): invite-only sign-in, profile, language (EN/SW), sessions.
2. **Workspaces + My Day + Tasks (M2):** guided workspace creation with review, simple lists per workspace, quick-add tasks with everyday-language dates, reminders stored, priorities, done/undone, My Day.
3. Notes and ideas, weekly planning view (proposed next milestone).
4. AI assistant with spending cap, workspace-aware, asks before acting.
5. University workspace depth: courses, documents with cited answers, flashcards, quizzes, study plan.
6. Responsive, accessible, bilingual UI. Data export and account deletion.

## 6. Non-goals for the MVP

- Billing, public sign-up, collaboration UI, the template marketplace.
- Healthcare or any regulated-records workspace (needs a legal, technical and operational review first).
- Sending reminders by email or push (stored now; delivery is a separate milestone).
- Integrations with external services.
- **Any change to the existing Android application** (see `SYSTEM_ARCHITECTURE.md` §1 and D-002).
- Claims of regulatory compliance.

## 7. Success metrics

| Metric | Target |
|---|---|
| Everyday usability | A secondary-school student, a teacher and a shopkeeper each complete "create a workspace → add 3 tasks → finish one → find tomorrow's tasks" **without help** (real sessions; none held yet) |
| Time to first task | < 60 seconds from first sign-in |
| Daily use (founder) | ≥ 5 days/week for 4 consecutive weeks |
| Isolation | 100% pass on cross-user / cross-workspace security tests |
| Grounding (later) | 0 fabricated citations; ≥ 85% correct on the course eval set |
| Cost (later) | AI spend ≤ the USD 20 monthly cap |

## 7a. UX principles

See **`UX_PRINCIPLES.md`**. It is binding for every milestone: plain language, guided first steps, helpful empty states, progressive disclosure, accessibility, recover-from-mistakes, and a usability checklist before a feature counts as done.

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
