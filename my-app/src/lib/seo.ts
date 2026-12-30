import type { Metadata } from "next"
import { APP_URL, SITE_URL } from "@/lib/constants"
import { isAppPath } from "@/lib/static-site"
const SITE_NAME = "Butwal Hacks"
const DEFAULT_KEYWORDS = ["Butwal Hacks", "youth tech community Nepal", "hackathons Western Nepal", "student innovation Lumbini", "nonprofit technology Nepal", "mentorship for youth Nepal"]

export const siteName = SITE_NAME
export const siteUrl = SITE_URL
export const siteKeywords = DEFAULT_KEYWORDS

/**
 * The site-wide share card (public/og-image-hoodie.png). New art gets a new
 * file name, because chat apps keep the old picture for the old address.
 * Every page falls back to it so a link preview never renders without an image.
 */
export const SITE_OG_IMAGE = {
  url: `${SITE_URL}/og-image-hoodie.png`,
  width: 1200,
  height: 630,
  alt: "Butwal Hacks: Lumbini's youth tech hub. Free tech events in Western Nepal.",
  type: "image/png",
} as const

/** Suffix the root layout's `title.template` appends to every child page title. */
export const TITLE_SUFFIX = ` | ${SITE_NAME}`

/**
 * The full document title for a page title: the brand is appended unless the
 * title already names it. Use it wherever the rendered title is needed as a
 * string (share cards, JSON-LD); metadata itself goes through the template.
 */
export function fullPageTitle(title: string): string {
  return title.includes(SITE_NAME) ? title : `${title}${TITLE_SUFFIX}`
}

/** One line of member-written text for a meta description, cut at a word. */
export function metaExcerpt(text: string | null | undefined, max = 155): string {
  const line = (text ?? "").replace(/\s+/g, " ").trim()
  if (line.length <= max) return line
  const cut = line.slice(0, max)
  const space = cut.lastIndexOf(" ")
  return `${cut.slice(0, space > 0 ? space : max - 1)}…`
}

/**
 * Build the metadata for a public page.
 *
 * Titles: pass the page's own name without the brand ("Hackathon Guides for
 * Students in Nepal"); the root layout's `title.template` appends
 * " | Butwal Hacks". A title that already contains the brand is emitted as
 * `title.absolute` so it is not branded twice.
 *
 * `image` and `robots` are optional. Without an image the page gets the
 * site-wide share card (`SITE_OG_IMAGE`). The whole `openGraph` object is
 * always re-emitted rather than patched, because Next replaces `openGraph`
 * shallowly and a partial object would drop `siteName`/`locale`/`images`
 * from the shared card.
 */
export function buildPageMetadata({ title, description, path, canonicalUrl, keywords = [], image, robots }: {
  title: string
  description: string
  path: string
  /** Absolute canonical, for a page whose home is another host (festivals). */
  canonicalUrl?: string
  keywords?: string[]
  image?: { url: string; alt: string; width?: number; height?: number }
  robots?: Metadata["robots"]
}): Metadata {
  // www only redirects app pages to the app, so their own address is there.
  const origin = isAppPath(path) ? APP_URL : SITE_URL
  const canonical = canonicalUrl ?? (path === "/" ? SITE_URL : `${origin}${path}`)
  const ogImage = image
    ? [{
        url: image.url,
        alt: image.alt,
        ...(image.width !== undefined ? { width: image.width } : {}),
        ...(image.height !== undefined ? { height: image.height } : {}),
      }]
    : [{ ...SITE_OG_IMAGE }]

  const documentTitle = fullPageTitle(title)

  return {
    title: title.includes(SITE_NAME) ? { absolute: title } : title,
    description,
    applicationName: SITE_NAME,
    category: "nonprofit technology community",
    keywords: [...DEFAULT_KEYWORDS, ...keywords],
    alternates: { canonical },
    robots: robots ?? { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } },
    openGraph: {
      title: documentTitle, description, url: canonical, siteName: SITE_NAME, locale: "en_US", type: "website",
      images: ogImage,
    },
    twitter: {
      card: "summary_large_image", title: documentTitle, description,
      images: [image ? image.url : SITE_OG_IMAGE.url],
    },
  }
}
