import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, MoonStar, Clock3, PartyPopper } from "lucide-react";
import {
  ALL_FESTIVALS,
  getFestivalAll,
  getFestivalsByGroupAll,
  TRADITION_META,
  festivalEventJsonLd,
  festivalCards,
  festivalCrumbs,
  festivalHref,
  festivalUrl,
  FESTIVALS_HREF,
  isFestivalIndexable,
  festivalPageTitle,
  festivalMetaDescription,
  festivalNeighbours,
  festivalWeekday,
  festivalAdLong,
  festivalBsLong,
  daysBetween,
  sameTraditionFestivals,
  sameMonthFestivals,
  type FestivalEntry,
} from "@/lib/festivals";
import { BS_MONTH_NAMES, BS_MONTH_NAMES_NE } from "@/lib/nepali-date";
import { buildPageMetadata } from "@/lib/seo";
import SafeJsonLd from "@/lib/json-ld";
import BreadcrumbJsonLd from "@/components/seo/breadcrumb-json-ld";

export async function generateStaticParams() {
  return ALL_FESTIVALS.map((f) => ({ slug: f.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const f = getFestivalAll(slug);
  if (!f) {
    return buildPageMetadata({
      title: "Festival Not Found",
      description: "We could not find that festival. Try the festival list.",
      path: `/festivals/${slug}`,
    });
  }
  const cards = festivalCards(f);
  return buildPageMetadata({
    title: festivalPageTitle(f),
    description: festivalMetaDescription(f),
    path: `/festivals/${f.slug}`,
    canonicalUrl: festivalUrl(f.slug),
    ...(cards
      ? { image: { url: cards.wide, alt: `${f.nameEn} ${f.bs[0]} (${f.nameNe})`, width: 1200, height: 630 } }
      : {}),
    // Thin or older-year duplicate pages stay reachable for visitors but out
    // of the index; the rule lives in lib/festivals.ts (isFestivalIndexable).
    robots: isFestivalIndexable(f) ? undefined : { index: false, follow: true },
  });
}

function adLong(y: number, m: number, d: number): string {
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Where a year's dates come from (see the header of each lib/festivals-*.ts). */
function sourceNote(year: number): string {
  return year === 2083
    ? "The 2083 BS dates follow the official patro of the Nepal Panchanga Nirnayak Samiti, as published in the Nepal Gazette holiday notice for 2083 (Ministry of Home Affairs, Falgun 18, 2082), and were cross-checked against Hamro Patro, Nepali Patro and Rat32 before going live."
    : `The ${year} BS dates are imported from the Hamro Patro feed and cover the major observances only.`;
}

function FestivalLinkList({ items, label }: { items: FestivalEntry[]; label: string }) {
  if (items.length === 0) return null;
  return (
    <ul className="mt-4 grid gap-2 sm:grid-cols-2" aria-label={label}>
      {items.map((s) => (
        <li key={s.slug}>
          <Link
            href={festivalHref(s.slug)}
            className="bh-card-interactive flex items-center justify-between gap-4 p-3"
          >
            <span className="font-semibold text-primary">{s.nameEn}</span>
            <span className="shrink-0 font-mono text-xs text-muted-foreground">
              {BS_MONTH_NAMES[s.bs[1] - 1]} {s.bs[2]}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function dayCount(n: number): string {
  if (n === 0) return "the same day";
  return `${Math.abs(n)} day${Math.abs(n) === 1 ? "" : "s"} ${n > 0 ? "later" : "earlier"}`;
}

/**
 * One permanent page per festival day. BS date is authoritative (dataset);
 * the AD line is the engine conversion. Bilingual inline: EN first, NE
 * right after, so no locale hook is needed on a static page.
 */
export default async function FestivalPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const f = getFestivalAll(slug);
  if (!f) notFound();

  const [by, bm, bd] = f.bs;
  const [ay, am, ad] = f.ad;
  const meta = TRADITION_META[f.tradition];
  const siblings = getFestivalsByGroupAll(f.group, f.bs[0]).filter((s) => s.slug !== f.slug);
  const { prev, next } = festivalNeighbours(f);
  const sameTradition = sameTraditionFestivals(f).slice(0, 8);
  const sameMonth = sameMonthFestivals(f);
  const weekday = festivalWeekday(f);
  const groupSize = siblings.length + 1;

  return (
    <div className="min-h-dvh bg-background px-6 pb-24 pt-32 md:px-20">
      <div className="mx-auto max-w-3xl">
        {isFestivalIndexable(f) && <SafeJsonLd data={festivalEventJsonLd(f)} />}
        <BreadcrumbJsonLd
          crumbs={festivalCrumbs(f)}
        />
        <Link
          href={FESTIVALS_HREF}
          className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-primary-red"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          All festivals
          <span className="text-muted-foreground">/ सबै चाडपर्व</span>
        </Link>

        <div className="mt-8 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-[10px] font-semibold text-muted-foreground">
            <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} aria-hidden="true" />
            {meta.en} / {meta.ne}
          </span>
          {f.publicHoliday && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-red/8 px-3 py-1 font-mono text-[10px] font-semibold text-primary-red">
              <PartyPopper className="h-3 w-3" aria-hidden="true" />
              Public holiday / सार्वजनिक बिदा
            </span>
          )}
        </div>

        <h1 className="mt-4 text-4xl font-bold tracking-tight text-primary md:text-5xl">
          {f.nameEn}
        </h1>
        <p className="mt-2 text-xl text-text-secondary">{f.nameNe}</p>

        <div className="bh-card mt-8 space-y-3 p-6">
          <p className="text-lg font-bold text-primary">
            {BS_MONTH_NAMES[bm - 1]} {bd}, {by} BS
          </p>
          <p className="font-mono text-sm text-muted-foreground">
            {BS_MONTH_NAMES_NE[bm - 1]} {bd}, {by} / {adLong(ay, am, ad)} AD
          </p>
          {f.tithi && (
            <p className="flex items-center gap-2 text-sm text-text-secondary">
              <MoonStar className="h-4 w-4 text-status-yellow" aria-hidden="true" />
              Tithi / तिथि: {f.tithi}
            </p>
          )}
          {f.muhurat && (
            <p className="flex items-center gap-2 text-sm text-text-secondary">
              <Clock3 className="h-4 w-4 text-status-blue" aria-hidden="true" />
              Muhurat / साइत: {f.muhurat}
            </p>
          )}
        </div>

        <div className="mt-8 space-y-4 text-lg leading-relaxed text-text-body">
          <p>{f.contextEn}</p>
          <p className="text-text-secondary">{f.contextNe}</p>
        </div>

        <section className="mt-12" aria-labelledby="at-a-glance">
          <h2 id="at-a-glance" className="text-xl font-bold text-primary">
            {f.nameEn} {by} at a glance
          </h2>
          <dl className="bh-card mt-4 grid gap-x-6 gap-y-3 p-6 text-sm sm:grid-cols-[max-content_1fr]">
            <dt className="font-semibold text-primary">Bikram Sambat date</dt>
            <dd className="text-text-secondary">{festivalBsLong(f)}</dd>
            <dt className="font-semibold text-primary">Gregorian date</dt>
            <dd className="text-text-secondary">
              {weekday}, {festivalAdLong(f)}
            </dd>
            <dt className="font-semibold text-primary">Tradition</dt>
            <dd className="text-text-secondary">
              {meta.en} ({meta.ne})
            </dd>
            {f.tithi && (
              <>
                <dt className="font-semibold text-primary">Lunar day (tithi)</dt>
                <dd className="text-text-secondary">{f.tithi}</dd>
              </>
            )}
            {f.muhurat && (
              <>
                <dt className="font-semibold text-primary">Auspicious time (muhurat)</dt>
                <dd className="text-text-secondary">{f.muhurat}</dd>
              </>
            )}
            <dt className="font-semibold text-primary">Public holiday</dt>
            <dd className="text-text-secondary">
              {f.publicHoliday
                ? `Yes, on the ${by} BS public holiday list`
                : `Not on the ${by} BS public holiday list`}
            </dd>
            {groupSize > 1 && (
              <>
                <dt className="font-semibold text-primary">Part of</dt>
                <dd className="text-text-secondary">
                  One of {groupSize} listed days of this festival in {by} BS (see below)
                </dd>
              </>
            )}
          </dl>
        </section>

        <section className="mt-12" aria-labelledby="faq">
          <h2 id="faq" className="text-xl font-bold text-primary">
            Questions about {f.nameEn} {by}
          </h2>
          <div className="mt-4 space-y-6 text-text-body">
            <div>
              <h3 className="font-semibold text-primary">
                When is {f.nameEn} in {by} BS?
              </h3>
              <p className="mt-1 leading-relaxed">
                {f.nameEn} falls on {festivalBsLong(f)}, which is {weekday},{" "}
                {festivalAdLong(f)} in the Gregorian calendar.
                {f.tithi ? ` The lunar day (tithi) is ${f.tithi}.` : ""}
                {f.muhurat ? ` The announced muhurat is ${f.muhurat}.` : ""}
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-primary">
                Is {f.nameEn} a public holiday in Nepal?
              </h3>
              <p className="mt-1 leading-relaxed">
                {f.publicHoliday
                  ? `Yes. ${f.nameEn} is marked as a public holiday for ${by} BS. Some days on the government holiday list apply only to certain groups or regions, as the description above notes where that is the case, so check with your school or office for its own arrangements.`
                  : `No. ${f.nameEn} is not marked as a public holiday for ${by} BS, so schools and offices follow their normal schedule unless they announce otherwise.`}
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-primary">
                Where do these dates come from?
              </h3>
              <p className="mt-1 leading-relaxed">
                {sourceNote(by)} The Bikram Sambat date is the authoritative one,
                and the Gregorian date is converted from it.
                {by === 2083 ? " An automated test checks every 2083 conversion, so a typo fails the build." : ""}
              </p>
            </div>
            {(prev || next) && (
              <div>
                <h3 className="font-semibold text-primary">
                  What comes before and after {f.nameEn}?
                </h3>
                <p className="mt-1 leading-relaxed">
                  {prev && (
                    <>
                      The festival day before it is{" "}
                      <Link href={festivalHref(prev.slug)} className="font-semibold text-primary-red hover:underline">
                        {prev.nameEn}
                      </Link>{" "}
                      on {festivalBsLong(prev)} ({dayCount(daysBetween(f, prev))}).{" "}
                    </>
                  )}
                  {next && (
                    <>
                      The next one is{" "}
                      <Link href={festivalHref(next.slug)} className="font-semibold text-primary-red hover:underline">
                        {next.nameEn}
                      </Link>{" "}
                      on {festivalBsLong(next)} ({dayCount(daysBetween(f, next))}).
                    </>
                  )}
                </p>
              </div>
            )}
          </div>
        </section>

        {sameMonth.length > 0 && (
          <section className="mt-12" aria-labelledby="same-month">
            <h2 id="same-month" className="text-xl font-bold text-primary">
              Also in {BS_MONTH_NAMES[bm - 1]} {by}
            </h2>
            <FestivalLinkList items={sameMonth} label={`Other festivals in ${BS_MONTH_NAMES[bm - 1]} ${by}`} />
          </section>
        )}

        {sameTradition.length > 0 && (
          <section className="mt-12" aria-labelledby="same-tradition">
            <h2 id="same-tradition" className="text-xl font-bold text-primary">
              Other {meta.en} observances in {by} BS
            </h2>
            <FestivalLinkList items={sameTradition} label={`Other ${meta.en} observances in ${by}`} />
          </section>
        )}

        <p className="mt-8 font-mono text-[11px] text-muted-foreground">
          Dates follow the patro for {f.bs[0]} BS.{" "}
          <Link href="https://www.butwalhacks.com/#calendar" className="font-bold text-primary-red hover:underline">
            See it on the calendar
          </Link>
        </p>

        {siblings.length > 0 && (
          <div className="mt-12">
            <h2 className="text-xl font-bold text-primary">
              More days of this festival
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              यही चाडका अरू दिनहरू
            </p>
            <ul className="mt-4 space-y-2">
              {siblings.map((s) => (
                <li key={s.slug}>
                  <Link
                    href={festivalHref(s.slug)}
                    className="bh-card-interactive flex items-center justify-between gap-4 p-4"
                  >
                    <span>
                      <span className="block font-semibold text-primary">
                        {s.nameEn}
                      </span>
                      <span className="block text-sm text-muted-foreground">
                        {s.nameNe}
                      </span>
                    </span>
                    <span className="shrink-0 font-mono text-xs text-muted-foreground">
                      BS {s.bs[1]}/{s.bs[2]}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
