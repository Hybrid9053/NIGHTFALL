# NIGHTFALL — Open issues & technical debt

| # | Issue | Severity | Planned fix |
|---|---|---|---|
| I-1 | GitHub remote not set up (postponed by founder). The username to use must be confirmed: the local Git identity and all existing remotes use **Hybrid9053**, but the M0 instruction said **Hybrid5390**. | Medium (no off-machine backup yet) | When the founder resumes GitHub: verify the account, create a private repo, push |
| I-2 | No off-machine backup of `~/nightfall` until a remote exists | Medium | I-1, or an encrypted local backup copy |
| I-3 | CSP allows `'unsafe-inline'` scripts (Next.js inline bootstrap) | Low | Nonce-based CSP via `proxy.ts` (M1, alongside auth) |
| I-4 | Kiswahili strings are first-draft translations | Low | Native-speaker review before the Personal Release |
| I-5 | Secret scanning uses a custom script instead of gitleaks (not installed; installation needs approval) | Low | Approve gitleaks + a pre-commit hook, or keep the script |
| I-6 | `npm audit`: 7 moderate advisories in **dev-only** tooling; production dependencies: 0 | Low | Re-check on the next dependency update; do not `--force` |
| I-7 | npm 12 blocked install scripts (e.g. esbuild postinstall). Tests and build work without them | Info | Approve specific scripts only if something breaks (`npm install-scripts ls`) |
| I-8 | Supabase local stack not initialised in M0 (deferred to keep M0 focused on product UI) | Info | `npx supabase init` + `supabase start` at the start of M1 |
| I-9 | Playwright not installed. Visual checks were done with headless Chrome screenshots; no E2E tests yet | Low | Add Playwright E2E in M1 (needs approval to install) |
| I-10 | Android app not yet moved to `android/` (kept at the root to avoid risk) | Info | Optional. Revisit when convenient; `git mv` makes it reversible |
| I-11 | Locale is fixed to English at runtime. The Kiswahili dictionary exists but there is no switcher | Info | Locale from profile/cookie in M1 |
