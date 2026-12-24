import { NextRequest, NextResponse } from "next/server";
import { auth0 } from "@/lib/auth0";
import { PORTAL_ROLES } from "@/lib/dashboard-access";
import { buildNonceCsp, generateNonce, usesNonceCsp } from "@/lib/csp";
import { applyCors } from "@/lib/cors";
import { sharedCookieDomain, SIGNED_IN_HINT } from "@/lib/cookie-domain";
import { isAppPath } from "@/lib/static-site";
import {
  handleLocalDev,
  redirectSignIn,
  redirectToDomain,
  requireAnyAuth,
  requireRole,
  requireRoleByPath,
  runAuthMiddleware,
} from "@/proxy-helpers";

const MARKETING_ROUTES = new Set([
  "/",
  "/about",
  "/blog",
  "/chapters",
  "/contact",
  "/cookie-policy",
  "/docs",
  "/events",
  "/explore",
  "/faq",
  "/gallery",
  "/governance",
  "/initiatives",
  "/legal",
  "/policies",
  "/privacy",
  "/learn",
  "/support",
  "/terms",
  "/transparency",
  "/offline",
]);

const MARKETING_PREFIXES = [
  "/blog/",
  "/events/",
  "/gallery/",
  "/initiatives/",
  "/legal/",
  "/policies/",
  "/docs/",
  "/explore/",
  "/p/",
  "/verify/",
  "/widget/",
  "/projects/",
];

const APP_PREFIXES = [
  "/dashboard/",
  "/portal/",
  "/p/",
  "/teams/",
  "/orgs/",
  "/api/",
];

const SHARED_PREFIXES = [
  "/auth/",
  "/_next/",
  "/api/",
];

function isMarketingHost(hostname: string): boolean {
  return (
    hostname === "localhost" ||
    hostname === "butwalhacks.com" ||
    hostname === "www.butwalhacks.com"
  );
}

function isAppHost(hostname: string): boolean {
  return (
    hostname === "app.localhost" ||
    hostname === "app.butwalhacks.com"
  );
}

function isCalendarHost(hostname: string): boolean {
  return (
    hostname === "calendar.localhost" ||
    hostname === "calendar.butwalhacks.com"
  );
}

function isRouteInSet(pathname: string, prefixes: string[]): boolean {
  return prefixes.some((p) => pathname === p || pathname.startsWith(p));
}

function isExactRouteMatch(pathname: string, routeSet: Set<string>): boolean {
  return routeSet.has(pathname);
}

/**
 * Forward `headers` to the render as request headers on a pass-through
 * response (`next()` or `rewrite()`), whichever helper created it.
 *
 * `NextResponse.next({ request: { headers } })` does this by listing every
 * forwarded header in `x-middleware-override-headers` and carrying each value
 * in `x-middleware-request-<name>`. The helpers and `auth0.middleware` build
 * their own responses, so the same encoding is applied here after the fact.
 * If a helper already overrode request headers, its list is extended rather
 * than replaced.
 */
function forwardRequestHeaders(
  request: NextRequest,
  response: NextResponse,
  headers: Record<string, string>,
): void {
  const isPassThrough =
    response.headers.has("x-middleware-next") || response.headers.has("x-middleware-rewrite");
  if (!isPassThrough) return;

  const existing = response.headers.get("x-middleware-override-headers");
  const keys = existing ? existing.split(",") : [];
  if (!existing) {
    request.headers.forEach((value, key) => {
      keys.push(key);
      response.headers.set(`x-middleware-request-${key}`, value);
    });
  }
  for (const [key, value] of Object.entries(headers)) {
    if (!keys.includes(key)) keys.push(key);
    response.headers.set(`x-middleware-request-${key}`, value);
  }
  response.headers.set("x-middleware-override-headers", keys.join(","));
}

/**
 * Sets the signed-in hint while there is a session cookie (`__session`, or its
 * chunks) and clears it once there is none. Appended as a raw header so the
 * cookies auth0 set on the response stay exactly as it wrote them.
 */
function syncSignedInHint(request: NextRequest, response: NextResponse): void {
  const signedIn =
    request.nextUrl.pathname !== "/auth/logout" &&
    (request.cookies.getAll().some((c) => c.name.startsWith("__session") && c.value) ||
      response.headers.getSetCookie().some((c) => /^__session\w*=[^;]/.test(c)));
  if (signedIn === request.cookies.has(SIGNED_IN_HINT)) return;

  const domain = sharedCookieDomain();
  response.headers.append(
    "set-cookie",
    `${SIGNED_IN_HINT}=1; Path=/; SameSite=Lax; Max-Age=${signedIn ? 2592000 : 0}` +
      (domain ? `; Domain=${domain}` : "") +
      (request.nextUrl.protocol === "https:" ? "; Secure" : ""),
  );
}

/**
 * Dynamically rendered routes (dashboard, portal, claim — see
 * `NONCE_ROUTE_PREFIXES`) get a fresh nonce and the nonce CSP, which has no
 * 'unsafe-inline'. Next.js reads the nonce from the request's CSP header
 * during render; the same policy replaces next.config's static one on the
 * response. Every other route keeps the static policy so it stays CDN-cached.
 *
 * Wrapping the router (rather than each branch) means no exit path —
 * helpers, auth0.middleware, rewrites, local dev — can skip it.
 */
export default async function proxy(request: NextRequest) {
  const response = await route(request);
  syncSignedInHint(request, response);
  // The static marketing site reads the session from here cross-origin
  // (components/auth-user-provider.tsx); allowlisted origins only.
  if (request.nextUrl.pathname === "/auth/profile") applyCors(request, response);
  if (!usesNonceCsp(request.nextUrl.pathname)) return response;

  const nonce = generateNonce();
  const csp = buildNonceCsp(nonce);
  forwardRequestHeaders(request, response, {
    "x-nonce": nonce,
    "content-security-policy": csp,
  });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

async function route(request: NextRequest): Promise<NextResponse> {
  const { hostname, pathname } = request.nextUrl;

  if (hostname === "localhost" || hostname === "app.localhost" || hostname === "127.0.0.1") {
    return handleLocalDev(request);
  }

  // Edge-level redirect avoids rendering the sign-in page (and its
  // meta-refresh fallback) which fails the axe meta-refresh accessibility audit.
  if (pathname === "/sign-in") {
    return redirectSignIn(request);
  }

  if (isRouteInSet(pathname, SHARED_PREFIXES)) {
    if (pathname.startsWith("/auth/")) {
      return runAuthMiddleware(request);
    }
    return NextResponse.next();
  }

  if (pathname.startsWith("/portal/")) {
    if (!isAppHost(hostname)) {
      return redirectToDomain(request, "app");
    }
    return requireRole(request, pathname, [...PORTAL_ROLES]);
  }

  if (isCalendarHost(hostname)) {
    if (pathname.startsWith("/_next/") || pathname.startsWith("/auth/")) {
      return NextResponse.next();
    }
    if (pathname.startsWith("/api/")) {
      return NextResponse.next();
    }
    return requireAnyAuth(request, pathname);
  }

  if (isAppHost(hostname)) {
    if (pathname === "/dashboard" || isRouteInSet(pathname, APP_PREFIXES)) {
      if (pathname === "/dashboard" || pathname.startsWith("/dashboard/") || pathname.startsWith("/portal/")) {
        return requireRoleByPath(request, pathname);
      }

      if (pathname.startsWith("/orgs/")) {
        return requireAnyAuth(request, pathname);
      }
      return NextResponse.next();
    }

    // Paths the static marketing site hands to the app (profiles, trust
    // markers, widgets, project pages: lib/static-site.ts) must render here;
    // bouncing them to the marketing host would loop once it is static.
    if (
      !isAppPath(pathname) &&
      (isExactRouteMatch(pathname, MARKETING_ROUTES) || isRouteInSet(pathname, MARKETING_PREFIXES))
    ) {
      return redirectToDomain(request, "main");
    }

    return NextResponse.next();
  }

  if (isMarketingHost(hostname)) {
    if (isExactRouteMatch(pathname, MARKETING_ROUTES) || isRouteInSet(pathname, MARKETING_PREFIXES)) {
      if (pathname.startsWith("/auth/")) {
        return auth0.middleware(request);
      }
      return NextResponse.next();
    }

    if (pathname === "/dashboard" || isRouteInSet(pathname, APP_PREFIXES)) {
      return redirectToDomain(request, "app");
    }

    return NextResponse.next();
  }

  const parts = hostname.split(".");
  if (parts.length >= 3) {
    const subdomain = parts[0];

    const SUBDOMAIN_MAP: Record<string, string> = {
      pokhara: "pokhara",
      kathmandu: "kathmandu",
      chitwan: "chitwan",
    };

    const slug = SUBDOMAIN_MAP[subdomain];

    if (slug) {
      if (pathname.startsWith("/api/") || pathname.startsWith("/auth/")) {
        return NextResponse.next();
      }

      const url = request.nextUrl.clone();
      url.pathname = pathname === "/"
        ? `/orgs/${slug}/dashboard`
        : `/orgs/${slug}${pathname}`;

      return NextResponse.rewrite(url);
    }
  }

  return NextResponse.next();
}

/**
 * Where the proxy runs. Every match is a billed function invocation, so the
 * marketing host — where most traffic lands and nearly every path is a plain
 * `NextResponse.next()` — only runs it on the paths `route()` actually acts
 * on there:
 *  - /sign-in and /auth/*            → sign-in redirect, Auth0 handlers
 *  - /dashboard, /portal, /portal/*, /teams/*, /orgs/* → app host redirect or
 *    nonce CSP (usesNonceCsp covers bare /dashboard and /portal)
 *  - /claim/*                        → per-request nonce CSP (usesNonceCsp)
 * Everything else on the marketing host (home, events, gallery, blog, …) is
 * served straight from the CDN with next.config's static headers, exactly
 * what the proxy's pass-through returned before.
 *
 * The app host also skips public profile, trust-marker, widget, sponsor and
 * project pages: route() only passes them through, and they are ISR (or
 * public), so a proxy run would be the only function cost of a cached view.
 *
 * Every other host (calendar., chapter subdomains, localhost, preview URLs)
 * keeps the full matcher, so their routing is unchanged.
 *
 * Next.js anchors `has`/`missing` values (^…$), so the host pattern matches
 * only the apex and www hosts. The values must stay inline literals: Next
 * analyses `config` statically and ignores variables.
 */
export const config = {
  matcher: [
    {
      source:
        "/((?!_next|api/|trpc/|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
      missing: [{ type: "header", key: "host", value: "(?:(?:www|app)\\.)?butwalhacks\\.com" }],
    },
    {
      source:
        "/((?!_next|api/|trpc/|p/|verify/|widget/|sponsor/|projects/|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
      has: [{ type: "header", key: "host", value: "app\\.butwalhacks\\.com" }],
    },
    {
      source: "/(sign-in|auth/.*|dashboard|dashboard/.*|portal|portal/.*|teams/.*|orgs/.*|claim/.*)",
      has: [{ type: "header", key: "host", value: "(?:www\\.)?butwalhacks\\.com" }],
    },
  ],
};
