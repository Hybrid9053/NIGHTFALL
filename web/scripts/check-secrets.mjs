#!/usr/bin/env node
/**
 * Lightweight secret scanner (temporary stand-in until gitleaks is approved — docs/ISSUES.md).
 *  1. Scans every file tracked or staged in the Git repo (excluding docs that document patterns).
 *  2. Scans the built client bundle (.next/static) if present — no secret may ever ship to browsers.
 * Prints file paths and rule names only, never the matched value. Exit 1 on any finding.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const RULES = [
  ["Anthropic API key", /sk-ant-[A-Za-z0-9_-]{20,}/],
  ["OpenAI API key", /sk-(proj-)?[A-Za-z0-9]{32,}/],
  ["Supabase secret key", /sb_secret_[A-Za-z0-9_-]{16,}/],
  ["Supabase service-role JWT", /eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]*cm9sZSI6InNlcnZpY2Vfcm9sZS[A-Za-z0-9_-]*\.[A-Za-z0-9_-]+/],
  ["AWS access key", /AKIA[0-9A-Z]{16}/],
  ["Google API key", /AIza[0-9A-Za-z_-]{35}/],
  ["GitHub token", /gh[pousr]_[A-Za-z0-9]{36,}/],
  ["Voyage API key", /pa-[A-Za-z0-9_-]{40,}/],
  ["Private key block", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  // Ignores env(...) placeholders such as supabase/config.toml's `secret = "env(NAME)"`.
  ["Generic secret assignment", /(?:password|passwd|secret|api[_-]?key|token)\s*[:=]\s*["'](?!env\()[^"'\s]{12,}["']/i],
];
const FORBIDDEN_FILES = [/(^|\/)\.env(\.(?!example$)[^/]*)?$/, /\.(jks|keystore|p12|pem)$/, /(^|\/)local\.properties$/];
const SKIP = [/^docs\//, /\.(ttf|woff2?|png|jpe?g|ico|apk|jar)$/, /package-lock\.json$/, /scripts\/check-secrets\.mjs$/];

const webDir = resolve(import.meta.dirname, "..");
const repoRoot = execFileSync("git", ["rev-parse", "--show-toplevel"], { cwd: webDir }).toString().trim();
const findings = [];

// Test files contain fixture passwords for throw-away local users; only the generic
// "secret assignment" heuristic is relaxed there — real key formats are still detected.
const FIXTURE_FILES = [/^web\/tests\//, /\.test\.ts$/];

function scanText(label, text) {
  const isFixture = FIXTURE_FILES.some((re) => re.test(label));
  for (const [rule, re] of RULES) {
    if (isFixture && rule === "Generic secret assignment") continue;
    if (re.test(text)) findings.push(`${label}: ${rule}`);
  }
}

// 1. Repository files (tracked + staged + untracked-but-not-ignored)
const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { cwd: repoRoot })
  .toString()
  .split("\n")
  .filter(Boolean);
for (const f of files) {
  if (FORBIDDEN_FILES.some((re) => re.test(f))) findings.push(`${f}: forbidden file type would be committed`);
  if (SKIP.some((re) => re.test(f))) continue;
  const abs = join(repoRoot, f);
  if (!existsSync(abs) || statSync(abs).size > 2_000_000) continue;
  scanText(f, readFileSync(abs, "utf8"));
}

// 2. Client bundle
const staticDir = join(webDir, ".next", "static");
let bundleFiles = 0;
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(js|css|html|json)$/.test(name)) {
      bundleFiles++;
      const text = readFileSync(p, "utf8");
      scanText(`bundle:${relative(webDir, p)}`, text);
      if (/SUPABASE_SECRET|SERVICE_ROLE_KEY|ANTHROPIC_API_KEY/.test(text)) findings.push(`bundle:${relative(webDir, p)}: server secret variable name in client code`);
    }
  }
}
if (existsSync(staticDir)) walk(staticDir);

console.log(`check-secrets: scanned ${files.length} repo files, ${bundleFiles} client bundle files${existsSync(staticDir) ? "" : " (no build yet)"}.`);
if (findings.length) {
  console.error(`check-secrets: ${findings.length} finding(s):\n  - ${findings.join("\n  - ")}`);
  process.exit(1);
}
console.log("check-secrets: no secrets found ✔");
