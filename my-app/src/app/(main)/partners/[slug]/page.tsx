import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowUpRight } from "lucide-react"
import Breadcrumbs from "@/components/breadcrumbs"
import BreadcrumbJsonLd from "@/components/seo/breadcrumb-json-ld"
import SafeJsonLd from "@/lib/json-ld"
import { PartnerLogoImage } from "@/components/partners/partner-logo-image"
import { buildPageMetadata } from "@/lib/seo"
import { partnerLogoFor } from "@/lib/partner-logos"
import { partnerPageJsonLd } from "@/lib/schema"
import {
  CONTRIBUTION_LABELS,
  PARTNER_PROFILES,
  getPartnerProfile,
  type PartnerProfile,
} from "@/lib/partner-profiles"

export const dynamicParams = false

export function generateStaticParams() {
  return PARTNER_PROFILES.map((p) => ({ slug: p.slug }))
}

/** "supports" for the current Supported by list, "supported" for past event sponsors. */
function pageTitle(p: PartnerProfile): string {
  if (p.relationship === "collaborator") return `${p.name} and Butwal Hacks: a collaboration`
  return `How ${p.name} ${p.host ? "supports" : "supported"} Butwal Hacks`
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const p = getPartnerProfile(slug)
  if (!p) return {}
  return buildPageMetadata({
    title: `${pageTitle(p)} — Butwal Hacks`,
    description: p.metaDescription,
    path: `/partners/${p.slug}`,
    keywords: [p.name, `${p.name} Butwal Hacks`, `${p.name} Nepal`],
  })
}

/**
 * One page per partner in the "Supported by" list: what they did, for which
 * events, and why it mattered, with a followed link to their own site. Static
 * content from lib/partner-profiles.ts, so it exports with the marketing site.
 */
export default async function PartnerPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const p = getPartnerProfile(slug)
  if (!p) notFound()

  const collaborator = p.relationship === "collaborator"
  const logo = p.logo ?? partnerLogoFor(p.url)
  const events = p.contributions.filter((c) => c.eventSlug)

  return (
    <main className="min-h-dvh bg-background">
      <BreadcrumbJsonLd
        crumbs={[
          { name: "Partners", path: "/partners" },
          { name: p.name, path: `/partners/${p.slug}` },
        ]}
      />
      <SafeJsonLd data={partnerPageJsonLd(p, logo?.light)} />

      <article className="mx-auto max-w-3xl px-4 py-14 sm:py-16">
        <Breadcrumbs
          items={[{ label: "Home", href: "/" }, { label: "Partners", href: "/partners" }, { label: p.name }]}
        />

        <header className="mt-8 flex flex-col gap-5 sm:flex-row sm:items-center">
          {logo && (
            <span className="flex h-20 w-28 shrink-0 items-center justify-center rounded-lg border border-border bg-surface p-3">
              <PartnerLogoImage logo={logo} alt={`${p.name} logo`} height={logo.wordmark && logo.width / logo.height > 3 ? 28 : 48} />
            </span>
          )}
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.15em] text-muted-foreground">
              {collaborator ? "Collaborator" : "Partner"}
            </p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-primary sm:text-4xl">
              {pageTitle(p)}
            </h1>
          </div>
        </header>

        <p className="mt-6 text-lg leading-relaxed text-text-body">{p.summary}</p>

        {(p.types.length > 0 || p.years.length > 0) && (
          <ul className="mt-5 flex flex-wrap gap-2" aria-label="Contribution">
            {p.types.map((t) => (
              <li
                key={t}
                className="rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold text-muted-foreground"
              >
                {CONTRIBUTION_LABELS[t]}
              </li>
            ))}
            {p.years.map((y) => (
              <li key={y} className="rounded-full border border-border bg-surface px-3 py-1 font-mono text-xs text-muted-foreground">
                {y}
              </li>
            ))}
          </ul>
        )}

        {p.about && (
          <section aria-labelledby="about" className="mt-10">
            <h2 id="about" className="text-xl font-bold tracking-tight text-primary">
              About {p.name}
            </h2>
            <p className="mt-3 leading-relaxed text-text-body">{p.about}</p>
          </section>
        )}

        <section aria-labelledby="how" className="mt-10">
          <h2 id="how" className="text-xl font-bold tracking-tight text-primary">
            {collaborator ? "How we worked together" : "How they helped"}
          </h2>
          <ul className="mt-4 space-y-4">
            {p.contributions.map((c) => (
              <li key={c.event} className="rounded-lg border border-border bg-surface p-5">
                <p className="font-semibold text-primary">
                  {c.eventSlug ? (
                    <Link href={`/events/${c.eventSlug}`} className="hover:text-primary-red hover:underline">
                      {c.event}
                    </Link>
                  ) : (
                    c.event
                  )}
                  {c.when && <span className="ml-2 font-mono text-xs font-normal text-muted-foreground">{c.when}</span>}
                </p>
                {c.role && <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{c.role}</p>}
                <p className="mt-2 text-sm leading-relaxed text-text-body">{c.detail}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="why" className="mt-10">
          <h2 id="why" className="text-xl font-bold tracking-tight text-primary">
            Why it matters
          </h2>
          <p className="mt-3 leading-relaxed text-text-body">{p.whyItMatters}</p>
        </section>

        {events.length > 0 && (
          <section aria-labelledby="events" className="mt-10">
            <h2 id="events" className="text-xl font-bold tracking-tight text-primary">
              Events supported
            </h2>
            <ul className="mt-3 space-y-2">
              {events.map((c) => (
                <li key={c.eventSlug}>
                  <Link href={`/events/${c.eventSlug}`} className="font-semibold text-primary-red hover:underline">
                    {c.event}
                  </Link>
                  {c.when && <span className="ml-2 text-sm text-muted-foreground">{c.when}</span>}
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="mt-10 flex flex-col gap-3 sm:flex-row">
          {p.url && (
          <a
            href={p.url}
            target="_blank"
            rel="noopener"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary-red px-5 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90"
          >
            Visit {p.name}
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
          )}
          <Link
            href="/partners"
            className="inline-flex items-center justify-center rounded-lg border border-border px-5 py-3 text-sm font-semibold text-primary transition-colors hover:bg-surface-hover"
          >
            All partners
          </Link>
        </div>

        <aside aria-labelledby="become" className="mt-14 rounded-lg border border-border bg-surface p-6">
          <h2 id="become" className="text-lg font-bold tracking-tight text-primary">
            Become a partner
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-text-body">
            Butwal Hacks events are free for students in Lumbini Province. If your organisation wants to help, tell us
            what you have in mind at{" "}
            <a href="mailto:contact@butwalhacks.com" className="font-semibold text-primary-red hover:underline">
              contact@butwalhacks.com
            </a>
            .
          </p>
          <Link
            href="/contact"
            className="mt-4 inline-flex items-center justify-center rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-background transition-opacity hover:opacity-90"
          >
            Talk to the team
          </Link>
        </aside>
      </article>
    </main>
  )
}
