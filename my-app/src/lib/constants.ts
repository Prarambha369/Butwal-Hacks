/**
 * Shared constants for Butwal Hacks.
 *
 * Centralizes environment variable access so components don't duplicate
 * the fallback logic. Import these instead of reading process.env directly.
 */

/**
 * App subdomain — auth routes live here.
 * In dev (localhost), env vars point to the same origin.
 * In production, NEXT_PUBLIC_APP_URL should be set to https://app.butwalhacks.com
 */
export const APP_URL: string =
  process.env.NEXT_PUBLIC_APP_URL || "https://app.butwalhacks.com";

/**
 * Public site URL — used for SEO metadata, canonical links, and Open Graph.
 *
 * Trimmed, and defaulted to the `www` host. Two reasons, both learned the
 * hard way:
 *
 * 1. Whitespace. This env var shipped to production as
 *    `https://butwalhacks.com \n` — a trailing space plus newline. Code that
 *    interpolates it into a template literal emits that whitespace *inside*
 *    the URL, corrupting all 228 `sitemap.xml` entries, the robots.txt
 *    `Sitemap:` line, the iCal feed, and claim links in outbound email.
 *    `new URL()` strips the whitespace silently, so the bug is invisible in
 *    canonicals and only appears in string output — the whole SEO surface.
 * 2. Host. The apex 307s to `www`, so a sitemap built on the apex lists 228
 *    URLs that are all redirects. The canonical host is `www`.
 *
 * Anything that needs a URL should import this, not read the env var, so
 * there is one place for the value and one place that normalises it.
 */
export const SITE_URL: string = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://www.butwalhacks.com"
).trim();

/**
 * The festival calendar's own static site (docs/CLOUDFLARE.md). Festival pages
 * are canonical there; the main site redirects /festivals/* to it.
 */
export const CALENDAR_ORIGIN = "https://calendar.butwalhacks.com";

/**
 * Contact email for the organization.
 */
export const CONTACT_EMAIL = "hello@butwalhacks.com";

/** Where sponsors write, and the link that asks for the CyberUtsav proposal. */
export const SPONSOR_EMAIL = "sponsor@butwalhacks.com";
export const SPONSOR_PROPOSAL_MAILTO = `mailto:${SPONSOR_EMAIL}?subject=${encodeURIComponent("Sponsor proposal for CyberUtsav 3.0 Lumbini")}`;

/** The only sponsor facts we publish: /support and /partners show the same two. */
export const SPONSOR_NEEDS = "Cash, printing, internet and mentors.";
export const SPONSOR_GETS = "Your brand shown at the event and on our social media.";

/** One text for /join, the home FAQ, the guide and the assistant. */
export const CYBERUTSAV_TEAM_RULE =
  "CyberUtsav 3.0 Lumbini (15–17 January 2027) is for teams of exactly 3 people. Whether you can join without a full team has not been announced yet. Questions? Write to contact@butwalhacks.com.";

/**
 * The "Generate with AI" button on the project form, and its route. Off since
 * December 2026: the pitch invents facts (user counts, features, tools the
 * person never mentioned). Turn it back on once a new prompt has been tried
 * with real calls and the pitch only says what the person wrote.
 */
export const PITCH_GENERATOR_ENABLED: boolean = false;
