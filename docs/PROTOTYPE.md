# NIGHTFALL — Interactive UX prototype

An interactive, clickable prototype of the full NIGHTFALL experience: Home, Assistant, Workspaces, Memory, Tools, University, Activity and Settings. It lives **inside the existing Next.js web app** but is isolated from the production code and data.

> **Nothing in the prototype is connected to a real backend or AI provider.** All data is sample data kept in your browser's local storage. Every simulated feature is labelled in the UI (amber "Simulated" badges).

## Run it

```bash
cd web
npm install
npm run dev                      # → http://localhost:3000/prototype
```

No Supabase, Docker or API keys are needed for the prototype. (The rest of the app still needs the setup in `web/README.md`.)

| Command | What it does |
|---|---|
| `npm run dev` then open `/prototype` | Prototype with real client-side routes (`/prototype/assistant`, …) |
| `npm run test:prototype` | Playwright tests (starts `next dev` on :3000 if needed). Report: `playwright-report/`, screenshots: `screenshots/` |
| `npm run build:prototype` | One self-contained file: `dist-prototype/nightfall-prototype.html` (open it directly, no server) |
| `NIGHTFALL_PROTOTYPE=1 npm run build && npm start` | Production build that includes the prototype. **Without** `NIGHTFALL_PROTOTYPE=1`, `/prototype` returns 404 in production |

If Playwright can't find a browser: `npx playwright install chromium` (or set `PLAYWRIGHT_BROWSERS_PATH`).

## Where the code is

```
web/src/app/prototype/          routes (layout + one page per section) and prototype.css
web/src/prototype/
  data.ts                       types + sample data (seed)
  store.tsx                     React context store, localStorage persistence, toasts, activity log
  sim.ts                        local "AI" text generators (replies, notes, practice questions)
  shell.tsx                     sidebar (collapsible), mobile bottom nav + drawer, top bar, breadcrumbs,
                                workspace switcher, notifications, user menu, global search (Ctrl/⌘ K)
  ui.tsx                        dialogs, confirm dialogs, menus, tabs, switches, fields, toasts…
  screens/*.tsx                 the eight screens
  nav.tsx / nav-hash.tsx        routing adapter: Next.js routes / hash routes (standalone file)
  standalone.tsx                entry point for the single-file build
web/tests/e2e/                  Playwright tests
web/scripts/build-prototype-standalone.mjs
```

Changes to existing files are minimal: `/prototype` was added to the session-free paths in `src/lib/auth-routes.ts` (with a unit test), plus npm scripts, dev dependencies (`@playwright/test`, `esbuild`, `@tailwindcss/cli`) and `.gitignore` entries. It reuses the app's design tokens (`globals.css`), Lato fonts, `Logo`, the icon set and `cx`.

## What is real and what is simulated

| Area | Genuinely works (in the browser) | Simulated |
|---|---|---|
| Navigation | Client-side routing, collapsible sidebar, mobile bottom nav + drawer, breadcrumbs, Ctrl/⌘ K search across all content | — |
| Data | Create / edit / delete everywhere; kept in `localStorage` (`nightfall.prototype.v1`) across refreshes; JSON export; reset | No server, no accounts. Sign-out shows an explanation |
| Assistant | Conversations, history, rename/delete with undo, model choice per workspace, attachments (name/size), message menu (copy, pin, save to memory, regenerate, delete), feedback, stop | **Replies are generated locally from templates** (with a typing effect). Typing "simulate error" shows the error + retry state. Voice uses a sample phrase; the microphone is never used |
| Workspaces | Create (validated), rename, delete (type the name to confirm), switch, personality, custom instructions, preferred model, allowed tools, memory privacy | Model names (Swift / Core / Deep) are placeholders |
| Memory | Search, filter, add/edit/delete, owner workspace, sharing (none / all / chosen), "view as workspace" permission preview | The assistant "uses" memories only inside simulated replies |
| Tools | Search, category + status filters, details, per-workspace permissions, connect/disconnect state | **All connections are simulated.** "Code host" fails on the first try to demonstrate the error state. "NIGHTFALL Tasks" is marked *Live in app* because tasks exist in the real app — the prototype does not read them |
| University | Courses (validated), topics + progress, file upload (type and 50 MB checks, drag-and-drop), search across courses/topics/documents/notes | **File contents are never read or uploaded**; only name/size/type are stored. Revision notes and practice questions are generated locally from topics |
| Activity | Search, workspace + type filters, details, remove with undo, clear | — |
| Settings | Every control saves: profile (validated), accent/density/text size/reduced motion, notifications + quiet hours, privacy (memory, history, retention, export, wipe), workspace permissions, AI defaults | Email notifications, analytics, voice preview |

## Test results (Playwright, Chromium)

19 tests, all passing — see `npm run test:prototype`. Covered:

1. Home opens · 2. every section via the sidebar, verified to be client-side (no reload) · 3–5. create → rename → switch workspace, personality/model/tools, then refresh and verify persistence · typed-confirmation delete · 6. chat send + simulated reply, model selector, attachment, message menu, error + retry, voice · 7. global search + no-results state · memory CRUD + sharing · tools connect/disconnect + error retry · 8–9. course creation (validation), document upload (processing → ready, bad type rejected), notes, practice · 10. every settings section + persistence · 11. dialogs/menus close with Escape / close button and return focus · activity filters + details · 12. mobile navigation on a 390 px phone · 13. **dead-button sweep**: every visible button on every screen is clicked and must change something · 14. no console errors in any test · 15. 1440 / 1280 / 768 / 390 / 360 px: no horizontal overflow, navigation reachable, dialogs fit, 44 px touch targets.

## Known limits

- English only (the real app's EN/SW i18n is not wired into the prototype copy).
- Data is per browser; clearing site data resets it.
- In `next dev` the Next.js dev indicator appears bottom-left; it is not part of the design.
