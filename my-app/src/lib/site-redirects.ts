/**
 * Consolidation redirects (permanent, SEO-safe): merged routes keep their
 * link equity by redirecting old URLs to their canonical homes.
 *
 * One list, two consumers: next.config.ts `redirects()` (Vercel) and the
 * `_redirects` file of the static marketing site (lib/static-site.ts).
 */
export type SiteRedirect = { source: string; destination: string; permanent: true };

export const SITE_REDIRECTS: SiteRedirect[] = [
  // /events/list was a near-duplicate of /events (which already has
  // upcoming/past tabs) and leaked DRAFT events publicly.
  { source: "/events/list", destination: "/events", permanent: true },
  // /programs/* folded into initiatives (single completed instance).
  { source: "/programs/annual-hackathon", destination: "/initiatives/hackathon", permanent: true },
  { source: "/programs", destination: "/initiatives", permanent: true },
  // /philosophy folded into /about#philosophy (the definition of us).
  { source: "/philosophy", destination: "/about#philosophy", permanent: true },
  // /profile/[bh_id] was byte-identical to /p/[slug_id] (same query,
  // same component). /p wins: shorter, ISR-cached, per-profile SEO.
  // NOTE: single named param only — a :path* wildcard corrupts Next's
  // generated route types (routes.d.ts) on this version.
  { source: "/profile/:bh_id", destination: "/p/:bh_id", permanent: true },
  // /community folded into /explore (directory, platforms, and the
  // sole testimonials surface all moved there).
  { source: "/community", destination: "/explore", permanent: true },
  // /initiatives list folded into /events#initiatives (detail pages
  // at /initiatives/[slug] stay).
  { source: "/initiatives", destination: "/events#initiatives", permanent: true },
  // /donors folded into /partners#donors (single recognition wall).
  { source: "/donors", destination: "/partners#donors", permanent: true },
  // /opportunities folded into /support#opportunities (listings live
  // on the sponsor page now).
  { source: "/opportunities", destination: "/support#opportunities", permanent: true },
  // /annual-report folded into /transparency?view=report (tab).
  { source: "/annual-report", destination: "/transparency?view=report", permanent: true },
  // Auth stubs consolidated: one /sign-in entry (mode + returnTo
  // passthrough) in front of Auth0 Universal Login.
  { source: "/login", destination: "/sign-in", permanent: true },
  { source: "/sign-up", destination: "/sign-in?mode=signup", permanent: true },
  // /resources + /docs index folded into /learn (docs subpages stay).
  { source: "/resources", destination: "/learn#resources", permanent: true },
  { source: "/docs", destination: "/learn#guides", permanent: true },
  // Placeholder blog posts removed (stock covers, template copy). Each slug
  // is listed on its own rather than a /blog/:slug wildcard so real posts are
  // never caught. These reserve the slugs: never publish a post under them.
  { source: "/blog/why-butwal-needs-community-tech", destination: "/blog", permanent: true },
  { source: "/blog/building-open-mentorship-culture", destination: "/blog", permanent: true },
  // /legal/privacy was a second, hand-written privacy policy that had drifted
  // from the canonical one. One privacy document now: policies/PRIVACY_POLICY.md
  // at /policies/privacy, which is also what registration consent links to.
  { source: "/legal/privacy", destination: "/policies/privacy", permanent: true },
  // There is no /legal index; the policy index is the home of every legal page.
  { source: "/legal", destination: "/policies", permanent: true },
];
