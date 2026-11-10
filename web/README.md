# NIGHTFALL — web

The NIGHTFALL web platform (Next.js 16 · React 19 · TypeScript · Tailwind CSS v4).
Product and architecture docs live in [`../docs`](../docs). The Android app lives at the repository root and is independent of this folder.

**Current milestone: M0 Foundation.** It covers the design system, application shell, navigation, workspace template registry, i18n (English/Kiswahili) and quality gates. There are no accounts, database or AI calls yet.

## Requirements
- Node.js ≥ 20.9 (developed on Node 24) and npm
- No environment variables are needed for M0. See `.env.example` for the names later milestones use.

## Run locally
```bash
cd ~/nightfall/web
npm install        # first time only
npm run dev        # http://localhost:3000
```
Production-mode check:
```bash
npm run build && npm run start   # http://localhost:3000
```

## Quality gates
| Command | What it does |
|---|---|
| `npm run typecheck` | Generates Next.js route types, then `tsc --noEmit` (strict) |
| `npm run lint` | ESLint (Next core-web-vitals + TS), zero warnings allowed. Bans the Supabase admin client and `NEXT_PUBLIC_*SECRET*` variables in `src/` |
| `npm run test` | Vitest: design-token parity + WCAG AA contrast, i18n key/placeholder parity, templates, navigation, AI defaults |
| `npm run build` | Production build |
| `npm run check:secrets` | Scans repo files and the built client bundle for credentials (prints paths only) |
| `npm run check` | All of the above, in order. Run before every commit |

## Structure
```
src/
  app/                  routes (App Router)
    (app)/              signed-in area with the app shell
      page.tsx          dashboard
      workspaces/ assistant/ library/ settings/ design/
    fonts/              Lato (SIL OFL), same files as the Android app
    globals.css         design tokens (Tailwind @theme)
  components/
    brand/ ui/ shell/ workspaces/
  design/tokens.ts      token source of truth (+ tests)
  i18n/                 en (reference) + sw dictionaries
  lib/                  navigation, workspace templates, AI defaults
scripts/check-secrets.mjs
```

## Security rules (summary)
- Never commit `.env*` files (gitignored). Never prefix a secret with `NEXT_PUBLIC_`.
- The Supabase service-role/secret key is only ever used by the future `worker/`. ESLint enforces this for `src/`.
- Security headers (CSP, frame-ancestors, nosniff, HSTS in production) are set in `next.config.ts`.
