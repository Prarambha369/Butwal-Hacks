import type { NextConfig } from "next";
import path from "path";
import { pageHeaders } from "./src/lib/security-headers";
import { SITE_REDIRECTS } from "./src/lib/site-redirects";
import { isAppPath } from "./src/lib/static-site";

/**
 * next.config.ts — production Next.js configuration for Butwal Hacks.
 *
 * Key settings:
 *  - poweredByHeader: disabled (removes "X-Powered-By: Next.js" response header)
 *  - reactStrictMode: enabled (catches common React pitfalls early)
 *  - images.remotePatterns: whitelist for external images (CDN, avatars)
 *  - Security headers: CSP (per-route frame-ancestors), HSTS,
 *    X-Content-Type-Options, Referrer-Policy, Permissions-Policy.
 *    Defined in src/lib/security-headers.ts, shared with the static site.
 *  - Redirects: src/lib/site-redirects.ts, shared with the static site.
 *  - Sentry: error monitoring via withSentryConfig wrapper
 *
 * BUILD_TARGET=static (scripts/build-static.mjs only) switches to a static
 * export of the marketing pages for Cloudflare: no headers()/redirects()
 * (they become _headers/_redirects files) and a Cloudinary image loader.
 * Vercel builds, `next dev` and tests never set it.
 */

const isStaticExport = process.env.BUILD_TARGET === "static"

// The full www address: the bare domain would add a second hop.
const WWW = "https://www.butwalhacks.com"
const onAppHost = [{ type: "host" as const, value: "app\\.butwalhacks\\.com" }]

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // sharp opens the Nepali certificate font and the hackday-2026 renderer reads
  // its blank PDFs and TTF fonts by path, which tracing cannot see.
  outputFileTracingIncludes: {
    "/api/certificates/**": [
      "./src/lib/certificates/fonts/*.ttf",
      "./src/lib/certificates/assets/*.pdf",
    ],
    "/api/events/**": ["./src/lib/certificates/fonts/*.ttf"],
    // The certificate preview measures its text with the PDF fonts.
    "/verify/**": ["./src/lib/certificates/fonts/*.ttf"],
    "/dashboard/hacker/certificates": ["./src/lib/certificates/fonts/*.ttf"],
    // The certificate email renders its small preview when it is sent.
    "/dashboard/organizer/events/**": [
      "./src/lib/certificates/fonts/*.ttf",
      "./public/certificates/*.webp",
    ],
  },
  ...(isStaticExport ? { output: "export" as const } : {}),
  // Pin the Turbopack root to the workspace root (repo root — one level up
  // from this app dir). npm workspaces hoists `next` to the repo-root
  // node_modules, so without an explicit root Turbopack can mis-infer (e.g.
  // a stray package-lock.json in the user's home dir) and then refuse to
  // compile anything, since deps outside the inferred root are blocked.
  turbopack: {
    root: path.resolve(process.cwd(), ".."),
  },

  experimental: {
    // Agent-driven upgrades stay on security releases only.
    agentUpgrade: "security",
  },



  images: {
    // Static export has no image optimiser; Cloudinary/Unsplash size images
    // through their URL params instead (src/lib/image-loader.ts).
    ...(isStaticExport
      ? { loader: "custom" as const, loaderFile: "./src/lib/image-loader.ts" }
      : {}),
    dangerouslyAllowSVG: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "api.dicebear.com",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
      // Auth0 profile pictures (Google, GitHub, LinkedIn, Auth0 default, Gravatar)
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
      {
        protocol: "https",
        hostname: "avatars.githubusercontent.com",
      },
      {
        protocol: "https",
        hostname: "media.licdn.com",
      },
      {
        protocol: "https",
        hostname: "cdn.auth0.com",
      },
      {
        protocol: "https",
        hostname: "s.gravatar.com",
      },
      // Project banners are static files on the marketing site. Rows store the
      // absolute URL because a relative path would be stripped by sanitizeUrl
      // when a team edits its project.
      {
        protocol: "https",
        hostname: "www.butwalhacks.com",
        pathname: "/images/projects/**",
      },
    ],
  },
  // ─── Consolidation redirects (permanent, SEO-safe) ───
  // Merged routes keep their link equity: old URLs 308 to canonical homes.
  // Static export cannot serve redirects or headers; the static build writes
  // them to _redirects and _headers instead (src/lib/static-site.ts).
  async redirects() {
    if (isStaticExport) return []
    return [
      // On the app host, an old address whose new home is on www goes there in
      // one hop. First, because the first match wins.
      ...SITE_REDIRECTS.filter((r) => !isAppPath(new URL(r.destination, WWW).pathname)).map((r) => ({
        ...r,
        has: onAppHost,
        destination: `${WWW}${r.destination}`,
      })),
      ...SITE_REDIRECTS,
      // The app would repeat the main site's sitemap. By host, and not in
      // SITE_REDIRECTS, because on www this file is the real one.
      { source: "/sitemap.xml", has: onAppHost, destination: `${WWW}/sitemap.xml`, permanent: true },
    ]
  },
  async headers() {
    if (isStaticExport) return []
    return [
      // Catch-all first, /widget second. Later rules win for duplicate keys, so
      // the widget's permissive frame-ancestors must come after the catch-all
      // or the catch-all's 'none' overrides it and widgets cannot be embedded.
      {
        source: "/:path*",
        headers: pageHeaders(false),
      },
      {
        source: "/widget/:path*",
        headers: pageHeaders(true),
      },
    ]
  },
};

// ─── Sentry — production error monitoring ────────────────────────
// Wraps the Next.js config with Sentry's Webpack/Vite plugin for
// automatic instrumentation and source map uploads.
//
// SENTRY_DSN must be set in the environment. In dev, Sentry is
// initialized but traces are sampled at 0% unless SENTRY_DSN is set.

import { withSentryConfig } from "@sentry/nextjs";

const sentryOptions = {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,

  // Upload source maps only in production CI (requires SENTRY_AUTH_TOKEN)
  disableServerWebpackPlugin: !process.env.SENTRY_AUTH_TOKEN,
  disableClientWebpackPlugin: !process.env.SENTRY_AUTH_TOKEN,

  // Don't send build-time telemetry to Sentry
  telemetry: false,

  // Suppress source map upload warnings when SENTRY_AUTH_TOKEN isn't set
  silent: !process.env.SENTRY_AUTH_TOKEN,

  // Hide source maps from production bundles (Sentry still gets them)
  hideSourceMaps: true,

  // Tree-shake Sentry debug statements from production bundles
  webpack: {
    treeshake: {
      removeDebugLogging: true,
    },
    automaticVercelMonitors: true,
  },
};

export default withSentryConfig(nextConfig, sentryOptions);
