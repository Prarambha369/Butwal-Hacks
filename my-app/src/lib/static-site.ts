/**
 * The static marketing site (www.butwalhacks.com on Cloudflare Pages)
 * versus the app (app.butwalhacks.com on Vercel). docs/CLOUDFLARE.md.
 *
 * Single source for:
 *   - which URL paths belong to the app (auth, dashboards, API, and pages
 *     whose content users edit and expect to see change immediately);
 *   - which route directories scripts/build-static.mjs leaves out of the
 *     static export;
 *   - the `_redirects` and `_headers` files the static site ships with;
 *   - src/proxy.ts, so the app host keeps serving these paths instead of
 *     bouncing them back to the marketing host.
 */
import { buildStaticCsp, CSP_REPORT_GROUP, CSP_REPORT_PATH } from "./csp";
import { TRANSPORT_HEADERS } from "./security-headers";
import { SITE_REDIRECTS } from "./site-redirects";
import { POLICIES, unpublishedPolicyRedirect } from "./policy-registry";
import { APP_MAINTENANCE, isAppMaintenance, MAINTENANCE_PATH } from "./app-maintenance";
import { CALENDAR_ORIGIN } from "./constants";

export { isAppMaintenance } from "./app-maintenance";

export const DEFAULT_APP_ORIGIN = "https://app.butwalhacks.com";

/** Whole sections owned by the app: `/x` and everything under it. */
export const APP_PREFIXES = [
  "/api",
  "/auth",
  "/dashboard",
  "/claim",
  "/sign-in",
  "/account-exists",
  "/calendar",
  // User-edited pages: profiles, sponsor pages, trust-marker checks and
  // embeddable profile widgets. Rendered by the app so edits show at once.
  "/p",
  "/sponsor",
  "/verify",
  "/widget",
  "/projects/impact",
  // Teams shows each signed-in member their pending invites, and nowhere
  // else does, so the whole section stays on the app.
  "/teams",
  // Reads its view from the query string (?view=report&year=), which a
  // static export cannot render, so it stays on the app.
  "/transparency",
] as const;

/** Single-segment detail pages owned by the app; their list pages are static. */
export const APP_DETAIL_PARENTS = ["/projects"] as const;

/** True when `pathname` is served by the app, not the static site. */
export function isAppPath(pathname: string): boolean {
  if (APP_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return true;
  return APP_DETAIL_PARENTS.some((parent) => {
    if (!pathname.startsWith(`${parent}/`)) return false;
    const rest = pathname.slice(parent.length + 1);
    return rest.length > 0 && !rest.includes("/");
  });
}

/**
 * Route directories (under src/app) that the static export leaves out. Must
 * cover every app path above, plus anything that cannot be exported.
 */
export const STATIC_EXCLUDED_ROUTE_DIRS: readonly string[] = [
  // Its notFound() exports as an ordinary file that answers 200, so while there
  // is no maintenance the page must not be there at all.
  ...(APP_MAINTENANCE ? [] : ["(main)/maintenance"]),
  "api",
  "(auth)",
  "calendar",
  "p",
  "verify",
  "widget",
  "(main)/dashboard",
  "(main)/account-exists",
  "(main)/sponsor",
  "(main)/projects/impact",
  "(main)/projects/[id]",
  "(main)/teams",
  "(main)/transparency",
];

/**
 * `_redirects` for the static site. Consolidation redirects first (308, as
 * Next sends them), then every app path to the app origin: 307 for /api so
 * a POST stays a POST, 302 elsewhere so a later move back is not stuck in
 * browser caches. Query strings pass through.
 *
 * During app maintenance (lib/app-maintenance.ts) app paths are not sent to
 * the app at all: each one serves the "Under maintenance" page in place
 * (a 200 rewrite, so the URL stays as the visitor typed it).
 */
export function staticRedirectsFile(
  appOrigin = DEFAULT_APP_ORIGIN,
  options: { maintenance?: boolean } = {},
): string {
  const maintenance = options.maintenance ?? isAppMaintenance();
  // Pages counts every rule from the first dynamic one onward against the
  // 100-rule dynamic limit, so all static rules must come before the first
  // dynamic rule. Each group keeps its relative order.
  const staticLines: string[] = [];
  const dynamicLines: string[] = [];
  const rule = (source: string, line: string) => {
    (/[*:]/.test(source) ? dynamicLines : staticLines).push(line);
  };
  // Pages matches a rule exactly, so the form ending in a slash needs its own.
  // Vercel does this for us (trailingSlash is off).
  for (const r of SITE_REDIRECTS) {
    rule(r.source, `${r.source} ${r.destination} 308`);
    rule(r.source, `${r.source}/ ${r.destination} 308`);
  }
  // The festival calendar is its own site (scripts/build-calendar.mjs), where
  // a page lives at /<slug>. Permanent: these URLs are not coming back.
  staticLines.push(`/festivals ${CALENDAR_ORIGIN}/ 301`, `/festivals/ ${CALENDAR_ORIGIN}/ 301`);
  dynamicLines.push(`/festivals/:slug ${CALENDAR_ORIGIN}/:slug 301`, `/festivals/:slug/ ${CALENDAR_ORIGIN}/:slug 301`);
  if (maintenance) staticLines.push("# App under maintenance (lib/app-maintenance.ts): app paths show the notice.");
  for (const prefix of APP_PREFIXES) {
    if (maintenance) {
      staticLines.push(`${prefix} ${MAINTENANCE_PATH} 200`);
      dynamicLines.push(`${prefix}/* ${MAINTENANCE_PATH} 200`);
      continue;
    }
    const code = prefix === "/api" ? 307 : 302;
    staticLines.push(`${prefix} ${appOrigin}${prefix} ${code}`);
    dynamicLines.push(`${prefix}/* ${appOrigin}${prefix}/:splat ${code}`);
  }
  for (const parent of APP_DETAIL_PARENTS) {
    dynamicLines.push(maintenance ? `${parent}/:id ${MAINTENANCE_PATH} 200` : `${parent}/:id ${appOrigin}${parent}/:id 302`);
  }
  // Policies still under legal review: a real HTTP redirect instead of the
  // exported page's meta refresh. 302, not 308: they are published in place
  // later, and a cached permanent redirect would hide them.
  staticLines.push("# Unpublished policies (lib/policy-registry.ts) redirect until published.");
  for (const policy of POLICIES) {
    if (policy.published) continue;
    staticLines.push(`/policies/${policy.slug} ${unpublishedPolicyRedirect(policy)} 302`);
  }
  const lines = [
    "# Generated by scripts/build-static.mjs from src/lib/static-site.ts",
    ...staticLines,
    ...dynamicLines,
  ];
  return `${lines.join("\n")}\n`;
}

/**
 * The page CSP for the static site: same policy as the app's static pages,
 * except violation reports go to the app (the static site has no API) and
 * forms may post to the app.
 */
export function staticSiteCsp(appOrigin = DEFAULT_APP_ORIGIN): string {
  return buildStaticCsp(false)
    .replace(`report-uri ${CSP_REPORT_PATH}`, `report-uri ${appOrigin}${CSP_REPORT_PATH}`)
    .replace("form-action 'self'", `form-action 'self' ${appOrigin}`);
}

/**
 * `_headers` for the static site: the app's transport headers and CSP on
 * every response, immutable caching for hashed build assets, and noindex on
 * previews so a pages.dev preview never competes with the real site.
 */
export function staticHeadersFile(options: { appOrigin?: string; noindex?: boolean } = {}): string {
  const appOrigin = options.appOrigin ?? DEFAULT_APP_ORIGIN;
  const all = [
    ...TRANSPORT_HEADERS,
    { key: "Content-Security-Policy", value: staticSiteCsp(appOrigin) },
    { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
    { key: "Reporting-Endpoints", value: `${CSP_REPORT_GROUP}="${appOrigin}${CSP_REPORT_PATH}"` },
    ...(options.noindex ? [{ key: "X-Robots-Tag", value: "noindex" }] : []),
  ];
  const lines = ["# Generated by scripts/build-static.mjs from src/lib/static-site.ts", "/*"];
  for (const h of all) lines.push(`  ${h.key}: ${h.value}`);
  lines.push("", "/_next/static/*", "  Cache-Control: public, max-age=31536000, immutable");
  return `${lines.join("\n")}\n`;
}
