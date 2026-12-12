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
import { CALENDAR_ORIGIN } from "./constants";
import { SITE_OG_IMAGE, TITLE_SUFFIX } from "./seo";
import { BS_MONTH_NAMES } from "./nepali-date";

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

/**
 * The festival calendar lives on its own static site (docs/CLOUDFLARE.md),
 * built from this same code with NEXT_PUBLIC_SITE_KIND=calendar. That host is
 * the canonical home of every festival page: www redirects /festivals/* there.
 */
export { CALENDAR_ORIGIN };
const ON_CALENDAR_SITE = process.env.NEXT_PUBLIC_SITE_KIND === "calendar";

/** Canonical URL of a festival page. */
export function festivalUrl(slug: string): string {
  return `${CALENDAR_ORIGIN}/${slug}`;
}

/** Link to a festival page: site-relative on the calendar site, absolute elsewhere. */
export function festivalHref(slug: string): string {
  return ON_CALENDAR_SITE ? `/${slug}` : festivalUrl(slug);
}

/** Breadcrumb trail under Home, for the site the page is built into. */
export function festivalCrumbs(f: FestivalEntry): { name: string; path: string }[] {
  return ON_CALENDAR_SITE
    ? [{ name: f.nameEn, path: `/${f.slug}` }]
    : [
        { name: "Festivals", path: "/festivals" },
        { name: f.nameEn, path: `/festivals/${f.slug}` },
      ];
}

/** Link to the festival index. */
export const FESTIVALS_HREF = ON_CALENDAR_SITE ? "/" : CALENDAR_ORIGIN;

/**
 * Share cards for an indexable festival: 1200x630 and 1200x1200, drawn by
 * scripts/festival-cards.mjs into calendar-site/public/festival-cards. Other
 * festival pages have no card and use the site share card.
 */
export function festivalCards(f: FestivalEntry): { wide: string; square: string } | null {
  if (!isFestivalIndexable(f)) return null;
  const base = `${CALENDAR_ORIGIN}/festival-cards/${f.slug}`;
  return { wide: `${base}.png`, square: `${base}-square.png` };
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
 * price-0 Offer; none of that is true of a nationwide public observance, so
 * it was removed. Location is the country the patro covers. No performer,
 * organizer or offers are invented to satisfy Search Console warnings.
 *
 * The image is the festival's own share card, in both shapes Google asks
 * for. There is no organizer: nobody hosts a national observance.
 */
export function festivalEventJsonLd(f: FestivalEntry) {
  const iso = adToIso(f.ad);
  const url = festivalUrl(f.slug);
  const cards = festivalCards(f);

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
    image: cards ? [cards.wide, cards.square] : [SITE_OG_IMAGE.url],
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

// ─── Page copy derived from the dataset ─────────────────────────────────
// Everything below is assembled from the entry's own fields (dates, tithi,
// muhurat, holiday flag, writeup) and its neighbours in the same BS year. No
// festival lore is added here: what a page says about a day is what the
// dataset says.

type Ymd = [number, number, number];

const cmp = (a: Ymd, b: Ymd) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** "Sunday", from the AD date. */
export function festivalWeekday(f: FestivalEntry): string {
  const [y, m, d] = f.ad;
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

/** "October 21, 2026", from the AD date. */
export function festivalAdLong(f: FestivalEntry): string {
  const [y, m, d] = f.ad;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** "Kartik 4, 2083 BS". */
export function festivalBsLong(f: FestivalEntry): string {
  const [y, m, d] = f.bs;
  return `${BS_MONTH_NAMES[m - 1]} ${d}, ${y} BS`;
}

/** Longest page title (with the layout's brand suffix) we aim for. */
export const FESTIVAL_TITLE_MAX = 60;

/**
 * Page title without the brand. Keeps the Nepali name when the full title
 * still fits in FESTIVAL_TITLE_MAX characters, otherwise drops it (the h1
 * and the page body still carry it).
 */
export function festivalPageTitle(f: FestivalEntry): string {
  const withNe = `${f.nameEn} ${f.bs[0]} (${f.nameNe})`;
  if (withNe.length + TITLE_SUFFIX.length <= FESTIVAL_TITLE_MAX) return withNe;
  return `${f.nameEn} ${f.bs[0]}`;
}

export const FESTIVAL_DESCRIPTION_MAX = 160;

/** First sentence of a writeup ("Day 7: x. More." → "Day 7: x."). */
function firstSentence(s: string): string {
  const m = s.match(/^.*?[.!?](\s|$)/);
  return (m ? m[0] : s).trim();
}

/** Writeup up to its first colon or semicolon ("A meets B: x, y." → "A meets B."). */
function firstClause(s: string): string {
  const sentence = firstSentence(s);
  const m = sentence.match(/^(.*?)[:;]\s/);
  return m ? `${m[1].trim()}.` : sentence;
}

/**
 * Meta description: date in BS and AD, the dataset's one-line writeup and,
 * where there is room, the weekday, tithi and holiday status. Built so it
 * stays within FESTIVAL_DESCRIPTION_MAX characters without cutting words.
 */
export function festivalMetaDescription(f: FestivalEntry): string {
  const date = `${f.nameEn} ${f.bs[0]} falls on ${festivalBsLong(f)}`;
  const ad = `(${festivalWeekday(f)}, ${festivalAdLong(f)})`;
  const adShort = `(${festivalAdLong(f)})`;
  const context = f.contextEn.trim();
  const extras = [
    f.tithi ? `Tithi: ${f.tithi}.` : "",
    // Skip when the writeup already qualifies the holiday ("public holiday
    // for Christians"); a blanket line would contradict it.
    f.publicHoliday && !/holiday/i.test(context) ? "Public holiday in Nepal." : "",
    `${TRADITION_META[f.tradition].en} observance.`,
  ].filter(Boolean);

  const compact = `${f.nameEn}: ${festivalBsLong(f)}`;

  const candidates: string[] = [];
  for (const lead of [date, compact]) {
    for (const when of [ad, adShort]) {
      for (const ctx of [...new Set([context, firstSentence(context), firstClause(context)])]) {
        for (let n = extras.length; n >= 0; n--) {
          candidates.push([`${lead} ${when}.`, ctx, ...extras.slice(0, n)].join(" "));
        }
      }
    }
  }
  candidates.push(`${date} ${adShort}.`);
  return candidates.find((c) => c.length <= FESTIVAL_DESCRIPTION_MAX) ?? candidates[candidates.length - 1];
}

/** All festivals of one BS year in date order. */
export function festivalsOfYear(year: number): FestivalEntry[] {
  return ALL_FESTIVALS.filter((f) => f.bs[0] === year).sort((a, b) => cmp(a.bs, b.bs) || a.slug.localeCompare(b.slug));
}

/** The festival days just before and after this one in the same BS year. */
export function festivalNeighbours(f: FestivalEntry): { prev: FestivalEntry | null; next: FestivalEntry | null } {
  const year = festivalsOfYear(f.bs[0]);
  const i = year.findIndex((x) => x.slug === f.slug);
  return { prev: i > 0 ? year[i - 1] : null, next: i >= 0 && i < year.length - 1 ? year[i + 1] : null };
}

/** Whole days between two festival dates (AD), b after a is positive. */
export function daysBetween(a: FestivalEntry, b: FestivalEntry): number {
  const t = ([y, m, d]: Ymd) => Date.UTC(y, m - 1, d);
  return Math.round((t(b.ad) - t(a.ad)) / 86_400_000);
}

/** Other festivals of the same tradition in the same BS year, in date order. */
export function sameTraditionFestivals(f: FestivalEntry): FestivalEntry[] {
  return festivalsOfYear(f.bs[0]).filter((x) => x.tradition === f.tradition && x.slug !== f.slug);
}

/** Other festivals in the same BS month and year, in date order. */
export function sameMonthFestivals(f: FestivalEntry): FestivalEntry[] {
  return festivalsOfYear(f.bs[0]).filter((x) => x.bs[1] === f.bs[1] && x.slug !== f.slug);
}
