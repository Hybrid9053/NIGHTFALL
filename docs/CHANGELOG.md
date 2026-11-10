# NIGHTFALL — Changelog

Completed work per milestone. Only verified, working functionality is listed.

## M0 — Foundation · 2026-11-10 · awaiting founder review

### Repository
- Local Git repository initialised in `~/nightfall` (branch `main`). The existing Android app was committed unchanged in the initial commit.
- `.gitignore` hardened: env files, keys and keystores, build outputs, node_modules, `.next`, Supabase local state.
- The Android app was verified intact after the initial commit: `./gradlew assembleDebug testDebugUnitTest` passed.
- Layout: the Android app stays at the repository root; the web platform is isolated in `web/`; docs are in `docs/` (D-001 option b; see the Decision Log).

### Web platform (`web/`)
- Next.js 16.4.6 + React 19.3 + TypeScript (strict) + Tailwind CSS v4, App Router, Cache Components.
- Design system:
  - Tokens are in `src/design/tokens.ts` and mirrored in `globals.css` (test-enforced).
  - Self-hosted Lato (100–600, the same files as Android).
  - Primitives: Button (primary/secondary/ghost/danger, disabled), Card, Badge, PageHeader, SectionHeader, EmptyState, Skeleton, inline icon set and the logo.
  - A living reference page at `/design`.
- App shell:
  - A responsive layout: desktop sidebar rail; mobile top bar with a focus-trapped drawer (Esc closes it, focus is restored).
  - A skip link, `aria-current` navigation and a reduced-motion respecting style.
- Navigation: Dashboard, Workspaces, Assistant, Library, Settings, plus the Design system page. Each section shows the milestone in which it becomes functional.
- Workspace foundation:
  - A typed template registry (University and Blank in MVP scope; Developer, Business, Research, Creator Studio and Personal planned).
  - A workspace switcher in its honest empty state.
- i18n: English (reference) and Kiswahili dictionaries, with key and placeholder parity tests.
- Approved AI defaults recorded in code (Claude Sonnet 5.5, USD 20 monthly hard cap). Display only; no AI calls exist yet.
- Security:
  - CSP and security headers, `X-Powered-By` removed.
  - ESLint rules banning the admin client and `NEXT_PUBLIC_` secrets in `src/`.
  - `scripts/check-secrets.mjs` scans the repo and the client bundle.
- Quality gates: `npm run check` runs typecheck, lint (0 warnings), 24 unit tests, production build and secret scan.
- CI workflow prepared (`.github/workflows/web-ci.yml`). It is inactive until the repository is pushed.
