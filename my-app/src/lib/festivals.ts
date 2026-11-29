/**
 * All festivals across BS years — one rollup for the calendar, festival
 * pages, and sitemap.
 *
 * - 2083 is Samiti-seeded (authoritative, human writeups).
 * - Other years are Hamro Patro-feed imports (major observances only)
 *   with human one-line writeups.
 */
import { FESTIVALS_2081 } from "./festivals-2081";
import { FESTIVALS_2082 } from "./festivals-2082";
import { FESTIVALS_2083, TRADITION_META, type FestivalEntry, type FestivalTradition } from "./festivals-2083";
import { siteUrl } from "./seo";

export type { FestivalEntry, FestivalTradition };
export { TRADITION_META };

export const ALL_FESTIVALS: FestivalEntry[] = [
  ...FESTIVALS_2081,
  ...FESTIVALS_2082,
  ...FESTIVALS_2083,
];

export function getFestivalAll(slug: string) {
  return ALL_FESTIVALS.find((f) => f.slug === slug) ?? null;
}

export function getFestivalsByGroupAll(group: string, year: number) {
  return ALL_FESTIVALS.filter((f) => f.bs[0] === year && f.group === group);
}

function adToIso([y, m, d]: [number, number, number]): string {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/**
 * Minimum-content rule for festival pages (Google: scaled content abuse,
 * helpful content). Every festival keeps its page, but only pages that add
 * something beyond a date and a reusable one-liner are indexable.
 *
 * A page is indexable when BOTH hold:
 *
 * 1. It carries sourced detail: a tithi, a muhurat or a public-holiday flag
 *    taken from the Samiti patro / Gazette notice, or a description of at
 *    least MIN_UNIQUE_CONTEXT_CHARS that no other entry reuses (year numbers
 *    ignored). The feed imports (2081/2082) carry none of these and repeat the
 *    same line every year, so they fail here by data, not by year.
 * 2. It is the newest qualifying entry of its observance (`group`). Older
 *    years of the same festival are near-duplicates of the current page.
 *
 * Everything else is `noindex, follow` and out of the sitemap. A new year's
 * file that ships sourced fields takes over automatically; one that ships
 * only one-liners stays out of the index. Do not pad descriptions to pass.
 */
export const MIN_UNIQUE_CONTEXT_CHARS = 80;

const normaliseContext = (s: string) => s.replace(/[0-9\u0966-\u096F]+/g, "#").trim().toLowerCase();

function hasSourcedDetail(f: FestivalEntry, contextUses: Map<string, number>): boolean {
  if (f.tithi || f.muhurat || f.publicHoliday) return true;
  return (
    f.contextEn.trim().length >= MIN_UNIQUE_CONTEXT_CHARS &&
    contextUses.get(normaliseContext(f.contextEn)) === 1
  );
}

/** Slugs of the indexable festival pages, derived from the dataset. */
export function indexableFestivalSlugs(festivals: FestivalEntry[] = ALL_FESTIVALS): Set<string> {
  const contextUses = new Map<string, number>();
  for (const f of festivals) {
    const k = normaliseContext(f.contextEn);
    contextUses.set(k, (contextUses.get(k) ?? 0) + 1);
  }
  const qualifying = festivals.filter((f) => hasSourcedDetail(f, contextUses));
  const newestYear = new Map<string, number>();
  for (const f of qualifying) newestYear.set(f.group, Math.max(newestYear.get(f.group) ?? 0, f.bs[0]));
  return new Set(qualifying.filter((f) => newestYear.get(f.group) === f.bs[0]).map((f) => f.slug));
}

const INDEXABLE = indexableFestivalSlugs();

export function isFestivalIndexable(f: FestivalEntry): boolean {
  return INDEXABLE.has(f.slug);
}

/**
 * schema.org/Event for one indexable festival page.
 *
 * Only facts the dataset holds. Earlier versions named Butwal Hacks as the
 * organizer, placed every festival at "<name>, Butwal" and attached a
 * price-0 Offer, and used the site logo as the event image; none of that is true of a nationwide public observance, so
 * it was removed. Location is the country the patro covers. No performer,
 * organizer or offers are invented to satisfy Search Console warnings.
 */
export function festivalEventJsonLd(f: FestivalEntry) {
  const iso = adToIso(f.ad);
  const url = `${siteUrl}/festivals/${f.slug}`;

  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: `${f.nameEn} ${f.bs[0]} (${f.nameNe})`,
    description: f.contextEn,
    startDate: iso,
    endDate: iso,
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    url,
    inLanguage: ["ne", "en"],
    location: {
      "@type": "Place",
      name: "Nepal",
      address: {
        "@type": "PostalAddress",
        addressCountry: "NP",
      },
    },
  };
}
