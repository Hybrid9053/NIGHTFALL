# NIGHTFALL — UX Principles (binding)

> Source: founder's product vision directive, 2026-11-10. Applies to every milestone.
> **Build for humans first. A powerful platform underneath, a simple experience on the surface.**

## 1. Who we design for
The **least technical** person in our audience: a secondary-school student, a shopkeeper, or someone who has never used productivity software. They should succeed *without* help. Experienced users get more power through progressive disclosure, never at the beginner's expense.

## 2. Language
| Use | Avoid |
|---|---|
| Add a task | Create a new task entity |
| Your documents | Knowledge repository |
| What would you like to do today? | Configure your productivity workflow |
| Lists | Sections / categories / schemas |
| Delete · Move to bin · Restore | Purge · soft-delete · archive state |
| Something went wrong. Your data is safe. Try again. | Error 500 / exception codes |

Rules:
- Short sentences, everyday words, in **both English and Kiswahili**. Every visible string lives in `web/src/i18n/*`, never hard-coded in components.
- **Never show internal names** in the UI: no milestone codes (M2…), table names, IDs or HTTP codes.
- Icons always come **with a text label** (icon-only buttons need an accessible label *and* a tooltip).
- Dates are human: "Today", "Tomorrow", "Fri 14 Nov", "Overdue · 2 days".

## 3. Structure
- **Few top-level places:** My Day · Tasks · Workspaces · Settings. Features appear in navigation only when they work.
- **One primary action per screen** (e.g. "Add a task"). Secondary actions are quieter.
- **Progressive disclosure:** the essentials first; details (reminder, list, priority, notes) behind "More options".
- **Sensible defaults:** e.g. a new task goes to the workspace you're in, or your Personal workspace; priority Normal; no reminder.

## 4. Guidance
- **No empty dashboard without guidance.** Every empty state explains what the area is for, gives an example and offers one clear button.
- **First run:** a new user is guided to create their first workspace and add a first task in under a minute.
- Examples in placeholders ("e.g. Pay electricity bill tomorrow").

## 5. Mistakes and safety
- Every destructive action is either **reversible** (Delete goes to "Recently deleted", restorable for 30 days) or **confirmed** (permanent delete asks the user to type the workspace name).
- Clear **success** messages ("Task added") and **error** messages that say what to do next.
- Forms keep the user's input after an error.
- Changing your mind is cheap: undo by re-opening a task, editing any field later.

## 6. Accessibility and devices
- WCAG 2.2 AA contrast (test-enforced tokens). Visible focus. Full keyboard use. Screen-reader labels.
- Touch targets ≥ 44×44 px on mobile.
- Works on a modest Android phone and a slow connection: server-rendered pages, little JavaScript, no heavy animation, `prefers-reduced-motion` respected.
- Loading states (skeletons) and recoverable error states with "Try again".

## 7. Trust
- The active workspace is always visible.
- Items from different workspaces shown together (My Day) are always **labelled with their workspace**.
- AI never acts without confirmation and never claims success on failure.
- No unnecessary personal data is collected.

## 8. Definition of done for a user-facing feature
A feature is not done until **all** are checked and recorded in the milestone report:
1. The end-to-end workflow is tested (automated where possible).
2. Desktop **and** mobile widths checked (screenshots).
3. A **beginner scenario** walked through (e.g. "a shopkeeper adds tomorrow's supplier order").
4. All labels in plain language, in EN and SW.
5. Mistakes are recoverable (wrong date, wrong workspace, accidental delete).
6. Unnecessary steps removed.
7. Information is protected (authorization tests).
8. The **seven product questions** answered: which problem, who has it, how it's easier, usable without tech experience?, what happens on a mistake, is information protected, is it genuinely useful?

## 9. Usability testing log
Real sessions with representative non-technical users (a student, a teacher, a small-business owner) are planned. **None have been held yet.** Results of walk-throughs by the developer are recorded separately and are **not** claimed as user testing.

| Date | Participant (role) | Real user? | Findings | Actions |
|---|---|---|---|---|
| 2026-11-10 | Developer walkthrough: shopkeeper on a 390px phone (automated E2E + screenshots) | **No** | U1 Teaching icon box empty (missing icon). U2 several "No tasks in this list" lines were noisy. U3 proposed name "Shop or business" was awkward. U4 "add something below" while the box is above. U5 a drag-handle-like icon suggested reordering that doesn't exist. U6 archiving every workspace showed the new-user welcome | All fixed in M2: icon added + test; one quiet "Other lists:" line; "My shop / Duka langu"; copy fixed; icon removed; dedicated "archived or deleted" message |
| 2026-11-10 | Developer walkthrough: Swahili teacher, desktop | **No** | Proposed lists and quick-add date words ("kesho") work in Swahili | — |
| 2026-11-10 | M3 acceptance walkthroughs A–F (student/phone, university, teacher, shopkeeper/phone, person without workspace) — automated E2E + screenshots | **No** | U7 week view too narrow at 1280px (titles broke mid-word). U8 reminder showed a redundant bell. U9 stray scrollbar line under chip rows. U10 "See all tasks" outdated. U11 "Today" repeated inside the Today section. U12 an undated task added on My Day disappeared from My Day. U13 "tomorrow's lesson" was read as a date | All fixed: 7 columns only on very wide screens; bell hidden for reminders; hidden scrollbars; "See all activities"; time-only for today; "Anytime" section; possessives ignored |
