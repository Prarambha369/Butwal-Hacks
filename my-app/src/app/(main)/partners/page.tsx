import type { Metadata } from "next"
import Link from "next/link"
import { Mail } from "lucide-react"
import Breadcrumbs from "@/components/breadcrumbs"
import { buildPageMetadata } from "@/lib/seo"
import { Ballu } from "@/components/mascot/ballu"
import { SPONSOR_EMAIL, SPONSOR_PROPOSAL_MAILTO } from "@/lib/constants"
import { PROMO_CONTEXT_LINE, PROMO_EVENT_PATH } from "@/lib/promo-popup"
import { getActivePartners } from "@/lib/public-reads/partners"
import { fallbackPartnerLogoSrc, logoDisplayHeight, partnerLogoFor } from "@/lib/partner-logos"
import { PartnerLogoImage } from "@/components/partners/partner-logo-image"
import { partnerWall } from "@/lib/partner-profiles"

export const metadata: Metadata = buildPageMetadata({
  title: "Partners Who Back Student Hackathons",
  description:
    "The organisations that support Butwal Hacks, and how to sponsor CyberUtsav 3.0 Lumbini, a free student hackathon in Butwal on 15–17 January 2027.",
  path: "/partners",
  keywords: ["Butwal Hacks partners", "sponsors Nepal hackathon", "support youth tech Nepal"],
})

export const revalidate = 300;

const SPONSOR_NEEDS = [
  {
    term: "What we need most",
    detail: "Food for the three days: lunch, high tea, snacks and drinking water.",
  },
  { term: "What also helps", detail: "Cash, prizes, printing, internet and mentors." },
  { term: "What you get", detail: "Your brand shown at the event and on our social media." },
]

/**
 * Every organisation that supports Butwal Hacks, once each (the same list as
 * the homepage strip, deduplicated by partnerWall), then the call for
 * CyberUtsav 3.0 Lumbini sponsors. The proposal and its prices go out by email,
 * never on the page. Keeps the `#donors` anchor that older links rely on.
 */
export default async function PartnersPage() {
  // One card per partner: table rows in the maintainers' order, duplicates
  // dropped, then any profile the table does not have yet. Events are not
  // listed here; each partner's own page credits its events and links to them.
  const partners = partnerWall(await getActivePartners())
  const SponsorHeading = partners.length > 0 ? "h2" : "h1"
  return (
    <main className="min-h-dvh bg-background">
      <section className="mx-auto max-w-6xl px-4 py-14 sm:py-16">
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Partners" }]} />
        {partners.length > 0 && (
          <section aria-labelledby="supported-by" className="mt-8">
            <h1 id="supported-by" className="text-2xl font-bold tracking-tight text-primary sm:text-3xl">
              Supported by
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              Organisations that back Butwal Hacks with funding, venues, prizes, platforms, or people. Open a partner to
              see what they did and for which events.
            </p>
            <p className="mt-3 max-w-2xl text-sm font-semibold leading-relaxed text-primary">
              We are looking for sponsors for CyberUtsav 3.0 Lumbini.{" "}
              <a href="#donors" className="text-primary-red underline underline-offset-4 hover:no-underline">
                See what we need
              </a>
            </p>
            <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {partners.map(({ key, name, profile, row }) => {
                const logo = profile?.logo ?? partnerLogoFor(profile?.url ?? row?.href)
                const collaborator = profile?.relationship === "collaborator"
                const fallbackSrc = logo || !row ? null : fallbackPartnerLogoSrc(row)
                const body = (
                  <>
                    <span className="flex h-12 items-center justify-center">
                      {logo ? (
                        <PartnerLogoImage logo={logo} alt={`${name} logo`} height={logoDisplayHeight(logo, 48)} />
                      ) : fallbackSrc ? (
                        // eslint-disable-next-line @next/next/no-img-element -- maintainer-set logo on an arbitrary host; static export has no optimiser
                        <img src={fallbackSrc} alt={`${name} logo`} height={48} width={48} loading="lazy" decoding="async" className="h-12 w-auto object-contain" />
                      ) : null}
                    </span>
                    {/* With a logo, its alt already names the partner. */}
                    <span
                      aria-hidden={logo || fallbackSrc ? true : undefined}
                      className="text-center text-sm font-semibold text-secondary transition-colors group-hover:text-primary"
                    >
                      {name}
                    </span>
                    {collaborator && (
                      <span className="rounded-full border border-border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Collaborator
                      </span>
                    )}
                  </>
                )
                const cls =
                  "group flex h-full flex-col items-center justify-center gap-3 rounded-lg border border-border bg-surface p-5 transition-colors hover:bg-surface-hover"
                return (
                  <li key={key}>
                    {profile ? (
                      <Link
                        href={`/partners/${profile.slug}`}
                        aria-label={
                          collaborator
                            ? `Learn how ${name} and Butwal Hacks work together`
                            : `Learn how ${name} supports Butwal Hacks`
                        }
                        className={cls}
                      >
                        {body}
                      </Link>
                    ) : row?.href ? (
                      <a href={row.href} target="_blank" rel="noopener noreferrer" className={cls}>
                        {body}
                      </a>
                    ) : (
                      <div className={cls}>{body}</div>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        <div className="mt-12 scroll-mt-24" id="donors">
          <div className="mx-auto max-w-3xl">
            <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center">
              <Ballu emotion="pointing" size={112} className="shrink-0" />
              <div className="min-w-0">
                <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-primary-red">
                  Sponsors wanted
                </p>
                <SponsorHeading className="text-4xl font-black leading-[1.05] tracking-tight text-primary sm:text-5xl">
                  Sponsor CyberUtsav 3.0 Lumbini
                </SponsorHeading>
                <p className="mt-3 max-w-prose text-base leading-relaxed text-muted-foreground">
                  We are looking for sponsors now. CyberUtsav 3.0 Lumbini is a free 3-day student hackathon for up to
                  150 students. It runs on {PROMO_CONTEXT_LINE.replace(" · ", " at ")}.
                </p>
              </div>
            </div>

            <dl className="mt-10 space-y-5 rounded-xl border border-border bg-surface p-6 sm:p-8">
              {SPONSOR_NEEDS.map(({ term, detail }) => (
                <div key={term}>
                  <dt className="text-sm font-bold text-primary">{term}</dt>
                  <dd className="mt-1 text-sm leading-relaxed text-secondary">{detail}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-8 flex flex-wrap gap-3">
              <a href={SPONSOR_PROPOSAL_MAILTO} className="bh-btn-primary text-sm">
                <Mail className="h-4 w-4" aria-hidden="true" />
                Email us for the proposal
              </a>
              <Link href={PROMO_EVENT_PATH} className="bh-btn-secondary text-sm">
                See the event
              </Link>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              You can also write to <span className="font-semibold text-primary">{SPONSOR_EMAIL}</span> or call{" "}
              <a href="tel:+9779768841245" className="font-semibold text-primary-red hover:underline">
                +977 976-8841245
              </a>
              .
            </p>
          </div>
        </div>

        <p className="mx-auto mt-10 max-w-3xl text-sm leading-relaxed text-muted-foreground">
          Already working with us and need something published?{" "}
          <Link href="/contact" className="font-semibold text-primary-red hover:underline">
            Message the team
          </Link>
          {" "}and we will add it once the paperwork is signed.
        </p>
      </section>
    </main>
  )
}
