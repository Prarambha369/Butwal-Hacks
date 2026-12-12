#!/usr/bin/env node
// IndexNow for the static marketing site (www.butwalhacks.com). Tells Bing,
// Yandex and the other IndexNow engines which pages a deploy added, changed
// or removed, so they recrawl those instead of waiting. See docs/CLOUDFLARE.md.
//
//   node scripts/indexnow.mjs changed --prev prev.json --next next.json [--wait-for BUILD] [--dry-run]
//   node scripts/indexnow.mjs full [--dry-run]
//
// How "changed" is decided: scripts/build-static.mjs writes
// indexnow-manifest.json into the export, mapping every sitemap URL to a hash
// of the page's visible text (title, description, body text; no scripts or
// markup, so new chunk hashes alone do not count as a change). The deploy job
// downloads the live manifest before deploying, then diffs it against the new
// one. With --wait-for it first waits until the live manifest reports that
// build id (commit + run, see buildId), so engines are only pinged once the
// new pages are being served, including on a content-only rebuild of the
// same commit.
//
// The key below is public by design: engines verify ownership by fetching
// /<key>.txt from the site. It is not a secret.
//
// Plain Node (>= 18, global fetch), no dependencies: CI runs it without
// `npm install`.

import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const INDEXNOW_KEY = "44b92bb8b54d4249bb9540374581aee8";
export const SITE_ORIGIN = "https://www.butwalhacks.com";
export const SITE_HOST = new URL(SITE_ORIGIN).host;
export const KEY_LOCATION = `${SITE_ORIGIN}/${INDEXNOW_KEY}.txt`;
/**
 * One key per host. `www` is the marketing site (the constants above); pass
 * `--site calendar` for the festival calendar (scripts/build-calendar.mjs),
 * whose key file is calendar-site/public/<key>.txt.
 */
export const SITES = {
  www: { origin: SITE_ORIGIN, key: INDEXNOW_KEY },
  calendar: { origin: "https://calendar.butwalhacks.com", key: "94cfe1f800dadf32b2087652f669a1a5" },
};
export const MANIFEST_FILE = "indexnow-manifest.json";
export const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";
/** IndexNow accepts at most 10,000 URLs per request. */
export const MAX_URLS_PER_REQUEST = 10_000;

/** The `<loc>` URLs of a sitemap, in order. */
export function sitemapUrls(xml) {
  return [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => decodeXml(m[1]));
}

function decodeXml(s) {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

/**
 * The text a reader (or a crawler indexing content) sees: the title, the meta
 * description and the body text. Scripts, styles and markup are dropped, so a
 * rebuild that only changes asset hashes or the RSC payload hashes the same.
 */
export function pageText(html) {
  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "";
  const description =
    /<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i.exec(html)?.[1] ??
    /<meta[^>]+content=["']([^"']*)["'][^>]*name=["']description["']/i.exec(html)?.[1] ??
    "";
  const body = (/<body[^>]*>([\s\S]*)<\/body>/i.exec(html)?.[1] ?? html)
    .replace(/<(script|style|noscript|template|svg)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ");
  return [title, description, body].join("\n").replace(/\s+/g, " ").trim();
}

export function hashText(text) {
  return createHash("sha256").update(text).digest("hex").slice(0, 16);
}

/** The exported HTML file for a URL path, or null. `/about` → about.html or about/index.html. */
export function htmlFileFor(outDir, pathname) {
  const clean = decodeURIComponent(pathname).replace(/\/+$/, "");
  const candidates = clean === "" ? ["index.html"] : [`${clean}.html`, `${clean}/index.html`];
  for (const rel of candidates) {
    const file = path.join(outDir, rel);
    if (fs.existsSync(file)) return file;
  }
  return null;
}

/**
 * Unique per deploy: commit, run and attempt in CI; "local" otherwise.
 * @param {Record<string, string | undefined>} [env]
 */
export function buildId(env = process.env) {
  if (!env.GITHUB_SHA || !env.GITHUB_RUN_ID) return "local";
  return `${env.GITHUB_SHA}.${env.GITHUB_RUN_ID}.${env.GITHUB_RUN_ATTEMPT ?? "1"}`;
}

/** { build, pages: { url: textHash }, missing } for every URL in the export's sitemap.xml. */
export function buildManifest(outDir, build) {
  const sitemap = path.join(outDir, "sitemap.xml");
  if (!fs.existsSync(sitemap)) throw new Error(`no sitemap.xml in ${outDir}`);
  const pages = {};
  const missing = [];
  for (const url of sitemapUrls(fs.readFileSync(sitemap, "utf8"))) {
    const file = htmlFileFor(outDir, new URL(url).pathname);
    if (!file) {
      missing.push(url);
      continue;
    }
    pages[url] = hashText(pageText(fs.readFileSync(file, "utf8")));
  }
  return { build, pages, missing };
}

/**
 * URLs to report: added or changed in `next`, plus removed from it (IndexNow
 * takes deletions too; the engine sees the 404 or redirect). Empty when there
 * is no previous manifest: a first run cannot tell what changed, and the full
 * submit (`full`) is the tool for that.
 */
export function changedUrls(prev, next) {
  const before = prev?.pages ?? {};
  const after = next?.pages ?? {};
  if (Object.keys(before).length === 0) return [];
  const changed = Object.keys(after).filter((url) => before[url] !== after[url]);
  const removed = Object.keys(before).filter((url) => !(url in after));
  return [...changed, ...removed];
}

/** Only URLs on the site's own host; IndexNow rejects a batch with a foreign one. */
export function ownUrls(urls, site = SITES.www) {
  const host = new URL(site.origin).host;
  return [...new Set(urls)].filter((u) => {
    try {
      return new URL(u).host === host;
    } catch {
      return false;
    }
  });
}

export function requestBody(urls, site = SITES.www) {
  return { host: new URL(site.origin).host, key: site.key, keyLocation: `${site.origin}/${site.key}.txt`, urlList: urls };
}

/** POSTs in batches. 200 and 202 are success; anything else throws with the status. */
export async function submit(urls, { fetchImpl = fetch, log = console.log, site = SITES.www } = {}) {
  for (let i = 0; i < urls.length; i += MAX_URLS_PER_REQUEST) {
    const batch = urls.slice(i, i + MAX_URLS_PER_REQUEST);
    const res = await fetchImpl(INDEXNOW_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify(requestBody(batch, site)),
    });
    if (res.status !== 200 && res.status !== 202) {
      const detail = await res.text().catch(() => "");
      throw new Error(`IndexNow answered ${res.status} for ${batch.length} URLs: ${detail.slice(0, 300)}`);
    }
    log(`IndexNow accepted ${batch.length} URLs (${res.status}).`);
  }
}

// ── CLI ─────────────────────────────────────────────────────────────────
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchText(url) {
  const res = await fetch(`${url}${url.includes("?") ? "&" : "?"}t=${Date.now()}`, {
    headers: { "Cache-Control": "no-cache" },
    redirect: "manual",
  });
  return { status: res.status, text: res.status === 200 ? await res.text() : "" };
}

/** The key file must be served as-is (200, no redirect) or engines reject the ping. */
async function checkKeyFile(site) {
  const location = `${site.origin}/${site.key}.txt`;
  const { status, text } = await fetchText(location);
  if (status !== 200 || text.trim() !== site.key) {
    throw new Error(`${location} answered ${status}${status === 200 ? " with the wrong content" : ""}`);
  }
}

async function waitForLiveBuild(build, site, timeoutMs = 10 * 60_000) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    try {
      const { status, text } = await fetchText(`${site.origin}/${MANIFEST_FILE}`);
      if (status === 200 && JSON.parse(text).build === build) return;
    } catch {
      // not live yet
    }
    if (Date.now() > deadline) throw new Error(`deploy ${build} not live after ${timeoutMs / 1000}s`);
    await sleep(15_000);
  }
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

async function main(argv) {
  const [command, ...rest] = argv;
  const opt = (name) => {
    const i = rest.indexOf(name);
    return i === -1 ? undefined : rest[i + 1];
  };
  const dryRun = rest.includes("--dry-run");
  const site = SITES[opt("--site") ?? "www"];
  if (!site) throw new Error(`--site must be one of: ${Object.keys(SITES).join(", ")}`);

  let urls;
  if (command === "changed") {
    const next = readJson(opt("--next"));
    if (!next) throw new Error("--next manifest missing or unreadable");
    const build = opt("--wait-for");
    if (build) {
      console.log(`Waiting for deploy ${build} to be live on ${site.origin}…`);
      await waitForLiveBuild(build, site);
    }
    const prev = readJson(opt("--prev"));
    if (!prev?.pages || Object.keys(prev.pages).length === 0) {
      console.log("No previous manifest, so nothing to compare. Run the IndexNow workflow once to submit the whole sitemap.");
      return;
    }
    urls = ownUrls(changedUrls(prev, next), site);
  } else if (command === "full") {
    const { status, text } = await fetchText(`${site.origin}/sitemap.xml`);
    if (status !== 200) throw new Error(`sitemap.xml answered ${status}`);
    urls = ownUrls(sitemapUrls(text), site);
  } else {
    throw new Error("usage: indexnow.mjs changed --prev FILE --next FILE [--wait-for BUILD] [--dry-run] | full [--dry-run]; add --site calendar for the festival calendar");
  }

  if (urls.length === 0) {
    console.log("No new, changed or removed pages; nothing to submit.");
    return;
  }
  console.log(`${urls.length} URL(s):\n${urls.map((u) => `  ${u}`).join("\n")}`);
  if (dryRun) {
    console.log("--dry-run: not submitted.");
    return;
  }
  await checkKeyFile(site);
  await submit(urls, { site });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((err) => {
    console.error(`::error::${err.message}`);
    process.exit(1);
  });
}
