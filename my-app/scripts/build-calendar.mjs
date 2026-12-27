#!/usr/bin/env node
// Builds the standalone festival calendar (calendar.butwalhacks.com) for its
// own Cloudflare Pages project. See docs/CLOUDFLARE.md.
//
//   node scripts/build-calendar.mjs
//
// How: copy this app to <repo>/.calendar-build, replace src/app with the
// calendar's own shell (calendar-site/app) plus the two festival pages, which
// move from /festivals and /festivals/<slug> to / and /<slug>, and run
// `next build` as a static export with NEXT_PUBLIC_SITE_KIND=calendar.
//
// The festival data is in the repository (src/lib/festivals-*.ts), so unlike
// scripts/build-static.mjs this needs no database and no secrets.

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { build as esbuild } from "esbuild";
import { buildId, buildManifest, MANIFEST_FILE, SITES } from "./indexnow.mjs";

const ORIGIN = SITES.calendar.origin;
const FREE_PLAN_ASSET_FILES = 20_000;
// Brand files shared with the main site. Everything else in public/ belongs to it.
const SHARED_PUBLIC = ["favicon.ico", "favicon.svg", "favicon-96x96.png", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "og-image-hoodie.png"];

const appDir = process.cwd();
const repoRoot = path.resolve(appDir, "..");
const work = path.join(repoRoot, ".calendar-build");
const outDir = path.join(work, "out");

function fail(message) {
  console.error(`✘ ${message}`);
  process.exit(1);
}

// ── 1. Response headers come from the same source as the main site ───────
const bundled = path.join(repoRoot, ".calendar-build-meta.mjs");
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

// ── 2. Working copy ─────────────────────────────────────────────────────
const SKIP = new Set(["node_modules", ".next", ".open-next", ".wrangler", "out", "e2e", "test-results", ".vercel", "public"]);
fs.rmSync(work, { recursive: true, force: true });
fs.cpSync(appDir, work, {
  recursive: true,
  filter: (src) => {
    const rel = path.relative(appDir, src);
    if (!rel) return true;
    if (SKIP.has(rel.split(path.sep)[0])) return false;
    const base = path.basename(src);
    if (base.startsWith(".env")) return false;
    if (base === "__tests__" || /\.test\.tsx?$/.test(base)) return false;
    return true;
  },
});
fs.symlinkSync(path.join(appDir, "node_modules"), path.join(work, "node_modules"), "dir");

// ── 3. The calendar's routes: its shell, the index at /, a page at /<slug> ─
const app = path.join(work, "src/app");
const festivals = path.join(appDir, "src/app/(main)/festivals");
fs.rmSync(app, { recursive: true });
fs.cpSync(path.join(appDir, "calendar-site/app"), app, { recursive: true });
fs.copyFileSync(path.join(appDir, "src/app/globals.css"), path.join(app, "globals.css"));
fs.copyFileSync(path.join(festivals, "page.tsx"), path.join(app, "page.tsx"));
fs.mkdirSync(path.join(app, "[slug]"));
fs.copyFileSync(path.join(festivals, "[slug]/page.tsx"), path.join(app, "[slug]/page.tsx"));
fs.rmSync(path.join(work, "src/proxy.ts"), { force: true });

fs.cpSync(path.join(appDir, "calendar-site/public"), path.join(work, "public"), { recursive: true });
for (const file of SHARED_PUBLIC) fs.copyFileSync(path.join(appDir, "public", file), path.join(work, "public", file));

// ── 4. Static export ────────────────────────────────────────────────────
const { status } = spawnSync("npx", ["next", "build"], {
  cwd: work,
  stdio: "inherit",
  env: { ...process.env, BUILD_TARGET: "static", NEXT_PUBLIC_SITE_KIND: "calendar", NEXT_PUBLIC_SITE_URL: ORIGIN, VERCEL: "" },
});
if (status !== 0) fail(`next build exited with ${status}`);

// ── 5. _headers and _redirects ──────────────────────────────────────────
// The pages.dev hostnames serve the same files; only the real host is indexed.
fs.writeFileSync(
  path.join(outDir, "_headers"),
  `${site.staticHeadersFile()}
https://:project.pages.dev/*
  X-Robots-Tag: noindex

https://:version.:project.pages.dev/*
  X-Robots-Tag: noindex
`,
);
// A /festivals path typed or pasted from the main site lands on the same page here.
fs.writeFileSync(path.join(outDir, "_redirects"), "/festivals / 301\n/festivals/ / 301\n/festivals/:slug /:slug 301\n/festivals/:slug/ /:slug 301\n");

// ── 6. IndexNow key and manifest (scripts/indexnow.mjs --site calendar) ──
if (!fs.existsSync(path.join(outDir, `${SITES.calendar.key}.txt`))) fail("the export has no IndexNow key file");
const manifest = buildManifest(outDir, buildId());
if (manifest.missing.length) fail(`sitemap URLs with no exported page: ${manifest.missing.join(", ")}`);
fs.writeFileSync(path.join(outDir, MANIFEST_FILE), JSON.stringify({ build: manifest.build, pages: manifest.pages }));

const files = fs.readdirSync(outDir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).length;
if (files > FREE_PLAN_ASSET_FILES) fail(`${files} files is over the ${FREE_PLAN_ASSET_FILES}-file Cloudflare Pages Free limit`);

console.log(`\n✔ Festival calendar in ${path.relative(repoRoot, outDir)}: ${files} files, ${Object.keys(manifest.pages).length} pages in the sitemap`);
