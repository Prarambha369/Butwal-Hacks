import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/constants'
import { createServiceClient } from '@/utils/supabase'
import { blogPosts, initiatives, events } from '@/lib/content'
import { PUBLISHED_POLICIES } from '@/lib/policy-registry'
import { isAppPath } from '@/lib/static-site'
import { PARTNER_PROFILES } from '@/lib/partner-profiles'
import { hasStarted } from '@/lib/event-status'

// Explicit so the static marketing export (scripts/build-static.mjs) can emit
// it; on Vercel metadata routes were already static by default.
export const dynamic = 'force-static'

const siteUrl = SITE_URL
// lastModified is set only where a real content date exists (blog posts).
// Static pages used to carry the build time, which told crawlers every page
// changed on every deploy; omitting it is more honest than a fake date.
// IndexNow (scripts/indexnow.mjs) reports real per-page changes instead.

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [
    // ─── Tier 1: Core entry points (priority 1.0) ──────────
    { url: siteUrl, changeFrequency: 'daily', priority: 1.0 },
    { url: `${siteUrl}/explore`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${siteUrl}/events`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${siteUrl}/projects`, changeFrequency: 'daily', priority: 0.9 },

    // ─── Tier 2: Important content (priority 0.8) ──────────
    // Only canonical URLs go here. /community, /initiatives and /donors were
    // folded into /explore, /events and /partners by the consolidation
    // redirects in next.config.ts; listing them asked crawlers to fetch URLs
    // that only ever 308. Their destinations are listed below.
    { url: `${siteUrl}/gallery`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${siteUrl}/sitemap`, changeFrequency: 'monthly', priority: 0.8 },

    // ─── Tier 2.5: Community features (priority 0.75) ─────
    { url: `${siteUrl}/mentors`, changeFrequency: 'weekly', priority: 0.75 },

    // ─── Tier 3: Supporting pages (priority 0.7) ──────────
    { url: `${siteUrl}/about`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${siteUrl}/support`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${siteUrl}/partners`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${siteUrl}/governance`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${siteUrl}/learn`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${siteUrl}/guides`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${siteUrl}/guides/how-to-join-a-hackathon-in-nepal`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${siteUrl}/docs/engineering/environment-setup`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${siteUrl}/contact`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${siteUrl}/join`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${siteUrl}/credentials/hackday`, changeFrequency: 'yearly', priority: 0.5 },

    // ─── Tier 4: Reference & Legal (priority 0.5-0.6) ─────
    // The Privacy Policy is /policies/privacy (published, emitted below);
    // /legal/privacy only redirects there. Terms of Use and the Cookie Notice
    // are served by their summary pages; /policies/terms and /policies/cookies
    // only redirect to them, so they are not listed either.
    { url: `${siteUrl}/legal/terms`, changeFrequency: 'yearly', priority: 0.5 },
    { url: `${siteUrl}/cookie-policy`, changeFrequency: 'yearly', priority: 0.5 },
    { url: `${siteUrl}/policies`, changeFrequency: 'monthly', priority: 0.6 },
  ]

  // ─── Dynamic: Policies ───────────────────────────────────────────────
  // Only published policies. The rest redirect while they are under legal
  // review, and a sitemap must not list URLs that only redirect.
  for (const policy of PUBLISHED_POLICIES) {
    entries.push({
      url: `${siteUrl}/policies/${policy.slug}`,
     
      changeFrequency: 'yearly',
      priority: 0.5,
    })
  }

  // ─── Static: Partner pages (lib/partner-profiles.ts) ─────
  for (const partner of PARTNER_PROFILES) {
    entries.push({
      url: `${siteUrl}/partners/${partner.slug}`,
     
      changeFrequency: 'monthly',
      priority: 0.6,
    })
  }

  // ─── Dynamic: Initiatives ─────────────────────────────────
  for (const initiative of initiatives) {
    entries.push({
      url: `${siteUrl}/initiatives/${initiative.slug}`,
     
      changeFrequency: 'weekly',
      priority: 0.8,
    })
  }

  // ─── Dynamic: Blog posts ──────────────────────────────────
  // `blogPosts` from content.ts is only the fallback now that posts live in
  // the database; DB rows are added below so member-authored posts are
  // discoverable too.
  const seenBlogUrls = new Set<string>()
  for (const post of blogPosts) {
    const url = `${siteUrl}/blog/${post.slug}`
    seenBlogUrls.add(url)
    entries.push({
      url,
      lastModified: new Date(post.publishedAt),
      changeFrequency: 'monthly',
      priority: 0.7,
    })
  }

  // ─── Chapters ─────────────────────────────────────────────
  // Intentionally omitted: the public directory is a "coming soon" page and
  // chapter detail pages are noindex legacy links, so listing them would ask
  // crawlers to index content the site no longer presents as current.

  // Festival pages are not listed: they live on calendar.butwalhacks.com,
  // which has its own sitemap (calendar-site/app/sitemap.ts), and /festivals/*
  // here only redirects.

  // content.ts events and DB events overlap: content.ts carries the tag
  // registry for events whose pages are served from the database, so both
  // loops would emit the same URL. Emit each URL once, preferring the
  // content.ts metadata (which knows the completion state).
  const seenEventUrls = new Set<string>()
  // An event's project page is empty until the event starts, so it is listed after that.
  const addEventProjects = (slug: string) => {
    const url = `${siteUrl}/events/${slug}/projects`
    if (seenEventUrls.has(url)) return
    seenEventUrls.add(url)
    entries.push({ url, changeFrequency: 'monthly', priority: 0.6 })
  }

  // ─── Dynamic: Events from content ─────────────────────────
  for (const event of events) {
    const url = `${siteUrl}/events/${event.slug}`
    seenEventUrls.add(url)
    entries.push({
      url,
     
      changeFrequency: event.status === 'completed' ? 'monthly' : 'weekly',
      priority: 0.8,
    })
    if (event.status === 'completed') addEventProjects(event.slug)
  }

  // ─── Dynamic: DB-driven routes ────────────────────────────
  // Select only columns that exist in supabase/migrations. A missing column
  // makes PostgREST return an error with null data, which silently drops the
  // whole section from the sitemap (events, projects, profiles and teams
  // were all missing in production because of `updated_at`/`status`).
  try {
    // Service client: anon RLS policies would silently block public reads,
    // leaving DB-backed URLs out of the sitemap. Best-effort; falls back to
    // static entries if env is missing.
    const supabase = createServiceClient()

    // Events from DB
    const { data: dbEvents } = await supabase
      .from('events')
      .select('slug, start_date')
      .eq('is_published', true)
      .not('slug', 'is', null)
      .limit(200)

    for (const event of dbEvents ?? []) {
      if (hasStarted(event)) addEventProjects(event.slug)
      const url = `${siteUrl}/events/${event.slug}`
      if (seenEventUrls.has(url)) continue
      seenEventUrls.add(url)
      entries.push({
        url,
        changeFrequency: 'weekly',
        priority: 0.8,
      })
    }

    // Blog posts from DB (member + maintainer authored)
    const { data: dbPosts } = await supabase
      .from('blog_posts')
      .select('slug, published_at, updated_at, cover_image')
      .eq('is_published', true)
      .limit(500)

    for (const post of dbPosts ?? []) {
      const url = `${siteUrl}/blog/${post.slug}`
      if (seenBlogUrls.has(url)) continue
      seenBlogUrls.add(url)
      const entry: MetadataRoute.Sitemap[number] = {
        url,
        // An edit after publish bumps updated_at (trigger, migration 137), so
        // crawlers learn the real last change; otherwise the publish date.
        lastModified: post.updated_at
          ? new Date(post.updated_at)
          : post.published_at
            ? new Date(post.published_at)
            : undefined,
        changeFrequency: 'monthly',
        priority: 0.7,
      }
      if ((post as any).cover_image) {
        entry.images = [(post as any).cover_image]
      }
      entries.push(entry)
    }

    // Projects, profiles (/p), sponsor pages and teams are app paths
    // (lib/static-site.ts APP_PREFIXES): on www they serve the maintenance
    // page (noindex) or redirect to the app origin, so they are not listed.
  } catch {
    // Silently fall back — static routes + content routes are enough
  }

  // /blog is listed only while it has posts. Empty, it renders a noindex
  // empty state (app/(main)/blog/page.tsx), and a sitemap must not submit a
  // noindex URL. Same source as the page: published DB rows, else content.ts.
  if (seenBlogUrls.size > 0) {
    entries.push({ url: `${siteUrl}/blog`, changeFrequency: 'weekly', priority: 0.8 })
  }

  // The sitemap is served by the static marketing site. App paths are never
  // content on this host: while the app is paused they render the noindex
  // "Under maintenance" page, and afterwards they 302 to app.butwalhacks.com.
  // Listing them made Search Console report "submitted URL marked noindex".
  return entries.filter((entry) => !isAppPath(new URL(entry.url).pathname))
}
