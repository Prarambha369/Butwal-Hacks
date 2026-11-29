import type { Metadata } from "next"
import Link from "next/link"
import Breadcrumbs from "@/components/breadcrumbs"
import { buildPageMetadata } from "@/lib/seo"
import { ComingSoon } from "@/components/ui/coming-soon"
import { getActivePartners } from "@/lib/public-reads/partners"
import { fallbackPartnerLogoSrc, partnerLogoFor } from "@/lib/partner-logos"
import { PartnerLogoImage } from "@/components/partners/partner-logo-image"
import { SPONSOR_TIERS, partnerProfileFor, partnersForEvent } from "@/lib/partner-profiles"

export const metadata: Metadata = buildPageMetadata({
  title: "Partners — Butwal Hacks",
  description:
    "The organisations that support Butwal Hacks and sponsored HackDay Butwal, with a page on what each one did for students in Lumbini Province.",
  path: "/partners",
  keywords: ["Butwal Hacks partners", "sponsors Nepal hackathon", "support youth tech Nepal"],
})

export const revalidate = 300;

/**
 * The organisations that already support Butwal Hacks (the same maintainer-
 * managed list as the homepage strip), then the partner programme, which is
 * not open yet: no tier or price is published. Keeps the `#donors` anchor
 * that older links rely on.
 */
export default async function PartnersPage() {
  // Rows whose profile is HackDay-only (no partner site in the table, added by
  // migration 152 for the homepage strip) are listed in the HackDay section
  // below instead, so they are not shown twice.
  const partners = (await getActivePartners()).filter((p) => {
    const profile = partnerProfileFor(p)
    return !profile || Boolean(profile.host)
  })
  const hackday = partnersForEvent("hackday-butwal")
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
              Organisations that back Butwal Hacks events with funding, venues, prizes, or people.
            </p>
            <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {partners.map((partner) => {
                const logo = partnerLogoFor(partner.href)
                const profile = partnerProfileFor(partner)
                const collaborator = profile?.relationship === "collaborator"
                const fallbackSrc = logo ? null : fallbackPartnerLogoSrc(partner)
                const body = (
                  <>
                    <span className="flex h-10 items-center justify-center">
                      {logo ? (
                        <PartnerLogoImage logo={logo} alt={`${partner.name} logo`} height={logo.wordmark && logo.width / logo.height > 3 ? 28 : 40} />
                      ) : fallbackSrc ? (
                        // eslint-disable-next-line @next/next/no-img-element -- maintainer-set logo on an arbitrary host; static export has no optimiser
                        <img src={fallbackSrc} alt={`${partner.name} logo`} height={40} width={40} loading="lazy" decoding="async" className="h-10 w-auto object-contain" />
                      ) : null}
                    </span>
                    {/* With a logo, its alt already names the partner. */}
                    <span
                      aria-hidden={logo || fallbackSrc ? true : undefined}
                      className="text-center text-sm font-semibold text-secondary transition-colors group-hover:text-primary"
                    >
                      {partner.name}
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
                  <li key={partner.id}>
                    {profile ? (
                      <Link
                        href={`/partners/${profile.slug}`}
                        aria-label={
                          collaborator
                            ? `Learn how ${partner.name} and Butwal Hacks work together`
                            : `Learn how ${partner.name} supports Butwal Hacks`
                        }
                        className={cls}
                      >
                        {body}
                      </Link>
                    ) : partner.href ? (
                      <a href={partner.href} target="_blank" rel="noopener noreferrer" className={cls}>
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

        {hackday.length > 0 && (
          <section aria-labelledby="hackday-sponsors" className="mt-14">
            <h2 id="hackday-sponsors" className="text-xl font-bold tracking-tight text-primary sm:text-2xl">
              HackDay Butwal sponsors and partners
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              The organisations credited for{" "}
              <Link href="/events/hackday-butwal" className="font-semibold text-primary-red hover:underline">
                HackDay Butwal
              </Link>
              , our free one-day hackathon on January 17, 2026.
            </p>
            {SPONSOR_TIERS.map((tier) => {
              const inTier = hackday.filter((s) => s.tier === tier.id)
              if (inTier.length === 0) return null
              return (
                <div key={tier.id} className="mt-6">
                  <h3 className="font-mono text-[11px] font-semibold uppercase tracking-[0.15em] text-muted-foreground">
                    {tier.label}
                  </h3>
                  <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    {inTier.map(({ profile, role }) => {
                      const logo = profile.logo ?? partnerLogoFor(profile.url)
                      return (
                        <li key={profile.slug}>
                          <Link
                            href={`/partners/${profile.slug}`}
                            aria-label={`Learn how ${profile.name} supported Butwal Hacks`}
                            className="group flex h-full flex-col items-center justify-center gap-2 rounded-lg border border-border bg-surface p-4 text-center transition-colors hover:bg-surface-hover"
                          >
                            {logo && (
                              <span className="flex h-12 items-center justify-center">
                                <PartnerLogoImage logo={logo} alt="" height={logo.wordmark && logo.width / logo.height > 3 ? 24 : 48} />
                              </span>
                            )}
                            <span className="text-sm font-semibold text-secondary transition-colors group-hover:text-primary">
                              {profile.name}
                            </span>
                            {role && !tier.label.startsWith(role) && (
                              <span className="text-xs text-muted-foreground">{role}</span>
                            )}
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )
            })}
          </section>
        )}

        <div className="mt-12" id="donors">
          <ComingSoon
            eyebrow="Partner programme"
            headingLevel={partners.length > 0 ? "h2" : "h1"}
            title="Partnerships are not open yet"
            description="We are writing the sponsorship terms before we publish any tier, logo, or price. When that is done, this page will list the organisations that back Butwal Hacks and exactly what their support pays for."
            planned={[
              "Sponsorship tiers with real prices and what each one funds.",
              "A partner wall of organisations that have signed.",
              "Recognition terms: logo placement, event credits, reporting.",
              "An annual partner report tied to the public budget.",
            ]}
            status="No sponsorship tier has been published yet. Nothing on this page is an offer."
            mascot="pointing"
            primary={{ label: "Support the mission", href: "/support" }}
            secondary={{ label: "Talk to the team", href: "/contact" }}
          />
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
