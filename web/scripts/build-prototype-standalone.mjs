#!/usr/bin/env node
/**
 * Builds the interactive prototype as ONE self-contained HTML file (no server needed):
 *   node scripts/build-prototype-standalone.mjs  →  dist-prototype/nightfall-prototype.html
 *
 * Same React screens as /prototype in the Next.js app. Differences:
 *  - routing uses #hash URLs (src/prototype/nav-hash.tsx) instead of Next.js routes
 *  - Lato is subset to Latin and inlined (needs `pyftsubset` from fonttools; falls back to system fonts)
 */
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "dist-prototype");
const tmp = join(out, ".tmp");
mkdirSync(tmp, { recursive: true });

// 1. JavaScript bundle
const navHash = join(root, "src/prototype/nav-hash.tsx");
const result = await build({
  entryPoints: [join(root, "src/prototype/standalone.tsx")],
  bundle: true,
  minify: true,
  format: "iife",
  target: "es2020",
  jsx: "automatic",
  write: false,
  define: { "process.env.NODE_ENV": '"production"' },
  alias: { "@": join(root, "src") },
  plugins: [
    {
      name: "hash-nav",
      setup(b) {
        b.onResolve({ filter: /^\.\.?\/nav$/ }, () => ({ path: navHash }));
      },
    },
  ],
  logLevel: "warning",
});
const js = result.outputFiles[0].text;

// 2. CSS: Tailwind (scans src/) + prototype styles
const cssIn = join(tmp, "in.css");
writeFileSync(
  cssIn,
  readFileSync(join(root, "src/app/globals.css"), "utf8").replace('@import "tailwindcss";', '@import "tailwindcss" source("../../src");') +
    "\n" +
    readFileSync(join(root, "src/app/prototype/prototype.css"), "utf8"),
);
const cssOut = join(tmp, "out.css");
execFileSync(join(root, "node_modules/.bin/tailwindcss"), ["-i", cssIn, "-o", cssOut, "--minify"], { cwd: root, stdio: "inherit" });
const css = readFileSync(cssOut, "utf8");

// 3. Fonts (optional subsetting)
let fontCss = ":root{--font-lato:ui-sans-serif,system-ui,sans-serif}";
const weights = { hairline: 100, thin: 200, light: 300, regular: 400, medium: 500, semibold: 600 };
try {
  const faces = Object.entries(weights).map(([name, w]) => {
    const src = join(root, `src/app/fonts/Lato-${name}.ttf`);
    const dst = join(tmp, `lato-${w}.woff`);
    execFileSync("pyftsubset", [src, "--unicodes=U+0000-00FF,U+2010-2027,U+2190-2193,U+2212", "--flavor=woff", `--output-file=${dst}`], { stdio: "ignore" });
    return `@font-face{font-family:Lato;font-weight:${w};font-style:normal;font-display:swap;src:url(data:font/woff;base64,${readFileSync(dst).toString("base64")}) format("woff")}`;
  });
  fontCss = faces.join("") + ":root{--font-lato:Lato}";
} catch {
  console.warn("pyftsubset not found — using system fonts in the standalone build.");
}

const logo = readFileSync(join(root, "src/app/icon.svg"), "utf8");
const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#000000">
<meta name="color-scheme" content="dark">
<title>NIGHTFALL · Interactive prototype</title>
<link rel="icon" href="data:image/svg+xml;base64,${Buffer.from(logo).toString("base64")}">
<style>${fontCss}${css}</style>
</head>
<body class="min-h-full">
<div id="root"></div>
<script>${js.replace(/<\/script/gi, "<\\/script")}</script>
</body>
</html>`;
writeFileSync(join(out, "nightfall-prototype.html"), html);
if (existsSync(tmp)) rmSync(tmp, { recursive: true });
console.log(`✓ dist-prototype/nightfall-prototype.html (${Math.round(html.length / 1024)} KB)`);
