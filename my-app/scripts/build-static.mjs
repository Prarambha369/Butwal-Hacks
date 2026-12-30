#!/usr/bin/env node
// Builds the static marketing site (www.butwalhacks.com) for Cloudflare
// Pages. The app (auth, dashboards, API, user-edited pages) stays on
// Vercel at app.butwalhacks.com. See docs/CLOUDFLARE.md.
//
//   node scripts/build-static.mjs [--app-origin URL] [--site-url URL] [--noindex]
//
// How: copy this app to <repo>/.static-build (one level under the repo root,
// like my-app, so the Turbopack root and node_modules resolution are the
// same), delete the app-only routes listed in src/lib/static-site.ts, and run
// `next build` with BUILD_TARGET=static (output: "export"). Then write the
// _redirects and _headers files Cloudflare applies to the static files.
//
// Data pages (events, gallery, ...) are rendered at build time
// from Supabase, so the build needs read access. It refuses to run without
// it and fails if any page reports that Supabase is not configured: a
// scheduled rebuild must never publish an empty site.

import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { build as esbuild } from "esbuild";
import { buildId, buildManifest, INDEXNOW_KEY, MANIFEST_FILE } from "./indexnow.mjs";

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i === -1 ? fallback : args[i + 1];
};
const appOrigin = opt("--app-origin", "https://app.butwalhacks.com").replace(/\/$/, "");
const siteUrl = opt("--site-url", "https://www.butwalhacks.com").replace(/\/$/, "");
const noindex = args.includes("--noindex");

const FREE_PLAN_ASSET_FILES = 20_000;
const HEADER_LINE_LIMIT = 2_000;
const EMPTY_DATA_MARKERS = ["SUPABASE_NOT_CONFIGURED", "Service-role config missing", "Supabase not configured"];

const appDir = process.cwd();
const repoRoot = path.resolve(appDir, "..");
const work = path.join(repoRoot, ".static-build");
const outDir = path.join(work, "out");

function fail(message) {
  console.error(`✘ ${message}`);
  process.exit(1);
}

// ── 0. Data access ────────────────────────────────────────────────────
const hasUrl = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL);
const hasKey = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY);
if (!hasUrl || !hasKey) {
  fail(
    "Supabase URL and service key must be set in the environment (not a .env file); " +
      "refusing to build a static site with empty data pages.",
  );
}

// The footer leaves Blog out while nothing is published. Asked once per build,
// so no page or visitor pays for it. If the question fails, the link stays.
async function blogIsEmpty() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  try {
    const res = await fetch(`${url}/rest/v1/blog_posts?select=id&is_published=eq.true&limit=1`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    });
    return res.ok && (await res.json()).length === 0;
  } catch {
    return false;
  }
}

// ── 1. Load the route split from src/lib/static-site.ts ─────────────────
const bundled = path.join(repoRoot, ".static-build-meta.mjs");
await esbuild({
  entryPoints: [path.join(appDir, "src/lib/static-site.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: bundled,
  logLevel: "error",
});
const site = await import(`${pathToFileURL(bundled).href}?t=${Date.now()}`);
fs.rmSync(bundled, { force: true });

// ── 2. Working copy without app-only routes ─────────────────────────────
const SKIP = new Set(["node_modules", ".next", ".open-next", ".wrangler", "out", "e2e", "test-results", ".vercel"]);
fs.rmSync(work, { recursive: true, force: true });
fs.cpSync(appDir, work, {
  recursive: true,
  filter: (src) => {
    const rel = path.relative(appDir, src);
    if (!rel) return true;
    const top = rel.split(path.sep)[0];
    if (SKIP.has(top)) return false;
    const base = path.basename(src);
    if (base.startsWith(".env")) return false; // values come from the process env only
    if (base === "__tests__" || /\.test\.tsx?$/.test(base)) return false;
    return true;
  },
});
const appModules = path.join(appDir, "node_modules");
if (fs.existsSync(appModules)) fs.symlinkSync(appModules, path.join(work, "node_modules"), "dir");

for (const dir of site.STATIC_EXCLUDED_ROUTE_DIRS) {
  fs.rmSync(path.join(work, "src/app", dir), { recursive: true, force: true });
}
fs.rmSync(path.join(work, "src/proxy.ts"), { force: true }); // no per-request code on a static site

// ── 3. Static export ────────────────────────────────────────────────────
const blogEmpty = await blogIsEmpty();
const logLines = [];
const code = await new Promise((resolve) => {
  const child = spawn("npx", ["next", "build"], {
    cwd: work,
    env: {
      ...process.env,
      BUILD_TARGET: "static",
      NEXT_PUBLIC_APP_ORIGIN: appOrigin,
      NEXT_PUBLIC_SITE_URL: siteUrl,
      NEXT_PUBLIC_BLOG_EMPTY: blogEmpty ? "1" : "",
      VERCEL: "",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  for (const stream of [child.stdout, child.stderr]) {
    stream.on("data", (chunk) => {
      process.stdout.write(chunk);
      logLines.push(chunk.toString());
    });
  }
  child.on("close", resolve);
});
if (code !== 0) fail(`next build exited with ${code}`);
const log = logLines.join("");
const marker = EMPTY_DATA_MARKERS.find((m) => log.includes(m));
if (marker) fail(`a page rendered without Supabase data ("${marker}"); not publishing an empty site.`);

// ── 4. _redirects and _headers ──────────────────────────────────────────
const headers = site.staticHeadersFile({ appOrigin, noindex });
const longLine = headers.split("\n").find((l) => l.length > HEADER_LINE_LIMIT);
if (longLine) fail(`_headers line over ${HEADER_LINE_LIMIT} characters: ${longLine.slice(0, 60)}…`);
fs.writeFileSync(path.join(outDir, "_headers"), headers);
// BUILD_TARGET=static here too, so lib/app-maintenance.ts applies to _redirects
// exactly as it did to the pages (banner and maintenance page).
process.env.BUILD_TARGET = "static";
fs.writeFileSync(path.join(outDir, "_redirects"), site.staticRedirectsFile(appOrigin));
if (site.isAppMaintenance() !== fs.existsSync(path.join(outDir, "maintenance.html"))) {
  fail(`app maintenance is ${site.isAppMaintenance() ? "on but the export has no" : "off but the export still has"} maintenance.html`);
}

// ── 4b. IndexNow ────────────────────────────────────────────────────────
// The key file must ship at the root, and the manifest lets the deploy job
// tell which pages changed (scripts/indexnow.mjs).
if (!fs.existsSync(path.join(outDir, `${INDEXNOW_KEY}.txt`))) fail(`the export has no ${INDEXNOW_KEY}.txt (IndexNow key file)`);
const manifest = buildManifest(outDir, buildId());
// A warning, not a failure: IndexNow is a hint, not worth blocking a deploy over.
if (manifest.missing.length) console.warn(`⚠ sitemap URLs with no exported page (left out of IndexNow): ${manifest.missing.join(", ")}`);
fs.writeFileSync(path.join(outDir, MANIFEST_FILE), JSON.stringify({ build: manifest.build, pages: manifest.pages }));

// ── 5. Free-plan checks ─────────────────────────────────────────────────
let files = 0;
(function count(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) count(path.join(dir, entry.name));
    else files++;
  }
})(outDir);
if (files > FREE_PLAN_ASSET_FILES) fail(`${files} files is over the ${FREE_PLAN_ASSET_FILES}-file Cloudflare Pages Free limit`);

// Pages applies at most 2,000 static and 100 dynamic _redirects rules, and
// counts every rule from the first dynamic one onward as dynamic.
const rules = fs.readFileSync(path.join(outDir, "_redirects"), "utf8").split("\n").filter((l) => l.trim() && !l.startsWith("#"));
const firstDynamic = rules.findIndex((l) => /[*:]/.test(l.split(/\s+/)[0]));
const dynamicRules = firstDynamic === -1 ? 0 : rules.length - firstDynamic;
const staticRules = rules.length - dynamicRules;
if (dynamicRules > 100 || staticRules > 2000) fail(`_redirects has ${dynamicRules} dynamic and ${staticRules} static rules; Pages allows 100 and 2,000`);

console.log(`\n✔ Static site in ${path.relative(repoRoot, outDir)}: ${files} files, app origin ${appOrigin}${noindex ? ", noindex" : ""}`);
