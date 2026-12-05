import type { Metadata } from "next"
import { notFound } from "next/navigation"
import Link from "next/link"
import { Calendar, ArrowRight, Sparkles } from "lucide-react"

import Breadcrumbs from "@/components/breadcrumbs"
import { getInitiativeBySlug, initiatives, events, blogPosts, getRelatedByTags, programs } from "@/lib/content"
import { buildPageMetadata } from "@/lib/seo"
import RelatedLinks from "@/components/home/related-links"
import AuthAwareCta from "@/components/auth-aware-cta"
import BreadcrumbJsonLd from "@/components/seo/breadcrumb-json-ld";

type InitiativeDetailPageProps = {
  params: Promise<{ slug: string }>
}

export function generateStaticParams() {
  return initiatives.map((initiative) => ({ slug: initiative.slug }))
}

export async function generateMetadata({ params }: InitiativeDetailPageProps): Promise<Metadata> {
  const { slug } = await params
  const initiative = getInitiativeBySlug(slug)

  if (!initiative) {
    return buildPageMetadata({
      title: "Initiative Not Found",
      description: "We could not find that initiative. See what is running instead.",
      path: `/initiatives/${slug}`,
    })
  }

  return buildPageMetadata({
    title: initiative.seoTitle,
    description: `${initiative.summary} Status: ${initiative.status}.`,
    path: `/initiatives/${initiative.slug}`,
  })
}

export default async function InitiativeDetailPage({ params }: InitiativeDetailPageProps) {
  const { slug } = await params
  const initiative = getInitiativeBySlug(slug)

  if (!initiative) {
    notFound()
  }

  const relatedEvents = events.filter((event) => event.initiativeSlug === slug)
  const pastInstances = programs.filter((program) => program.initiativeSlug === slug)

  return (
    <main className="min-h-dvh bg-background">
      {/* /initiatives itself 308s to /events, so it is not a crumb. */}
      <BreadcrumbJsonLd crumbs={[{ name: initiative.name, path: `/initiatives/${initiative.slug}` }]} />
      
      <section className="mx-auto max-w-4xl px-4 py-14 sm:py-16">
        <Breadcrumbs
          items={[
            { label: "Home", href: "/" },
            // /initiatives 308s to /events#initiatives (next.config.ts); link
            // the destination directly so the crumb costs no redirect hop.
            { label: "Initiatives", href: "/events#initiatives" },
            { label: initiative.name },
          ]}
        />
        <p className="text-xs uppercase tracking-wide text-secondary">Status: {initiative.status}</p>
        <h1 className="mt-3 text-4xl sm:text-5xl font-bold font-heading tracking-tight text-primary">{initiative.name}</h1>
        <p className="mt-5 text-base sm:text-lg text-secondary leading-relaxed">{initiative.summary}</p>

        {initiative.status !== "active" ? (
          <p className="mt-5 rounded-md border border-border bg-surface p-4 text-sm text-secondary">
            This initiative is currently {initiative.status} and presented for transparency as part of the public roadmap.
          </p>
        ) : null}

        <div className="mt-8 space-y-4 text-secondary leading-relaxed">
          {initiative.details.map((detail) => (
            <p key={detail}>{detail}</p>
          ))}
        </div>

        {/* Get Involved CTA */}
        {initiative.status === "active" && (
          <div className="mt-10 p-8 rounded-xl border border-primary-red/20 bg-primary-red/[0.02] text-center space-y-4">
            <Sparkles className="mx-auto h-8 w-8 text-primary-red" />
            <h2 className="text-2xl font-bold font-heading text-primary">Get Involved</h2>
            <p className="text-secondary max-w-md mx-auto">
              This initiative is active and looking for contributors. Sign up to participate in events and projects.
            </p>
            <AuthAwareCta
              actionHref="/dashboard/hacker"
              actionLabel="Get Started"
              returnTo={`/initiatives/${initiative.slug}`}
              variant="primary"
            />
          </div>
        )}

        {/* Related Events Section */}
        {relatedEvents.length > 0 && (
          <section className="mt-12 pt-12 border-t border-border">
            <div className="flex items-center gap-3 mb-6">
              <Calendar className="h-6 w-6 text-primary" />
              <h2 className="text-2xl font-semibold font-heading text-primary">Related Events</h2>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {relatedEvents.map((event) => (
                <article 
                  key={event.slug} 
                  className="rounded-xl border border-border bg-surface p-5 hover:shadow-md transition-shadow"
                >
                  <p className="text-xs uppercase tracking-wide text-secondary mb-2">
                    {event.status === "completed" ? "Completed" : "Planned"}
                  </p>
                  <h3 className="text-lg font-semibold text-primary mb-2">{event.title}</h3>
                  <p className="text-sm text-secondary mb-1">{event.dateLabel}</p>
                  <p className="text-sm text-secondary mb-4">{event.summary}</p>
                  <Link
                    href={`/events/${event.slug}`}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
                  >
                    View event details
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Past instances — dated editions of this track, folded in from /programs */}
        {pastInstances.length > 0 && (
          <section className="mt-12 pt-12 border-t border-border">
            <div className="flex items-center gap-3 mb-6">
              <Calendar className="h-6 w-6 text-primary" />
              <h2 className="text-2xl font-semibold font-heading text-primary">Past Editions</h2>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {pastInstances.map((program) => (
                <article
                  key={program.slug}
                  className="rounded-xl border border-border bg-surface p-5"
                >
                  <p className="text-xs uppercase tracking-wide text-secondary mb-2">
                    {program.dateLabel} · {program.location} · {program.price}
                  </p>
                  <h3 className="text-lg font-semibold text-primary mb-2">{program.title}</h3>
                  <p className="text-sm text-secondary mb-4">{program.tagline}</p>
                  <p className="text-sm text-secondary">
                    Open to: {program.whoCanParticipate.join("; ")}
                  </p>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Continue Reading: blog posts for deeper context, matched by tags */}
        <RelatedLinks
          title="Continue Reading"
          links={getRelatedByTags(blogPosts, initiative.tags).map((p) => ({
            title: p.title,
            description: p.excerpt,
            href: `/blog/${p.slug}`,
            image: p.cover_image,
            meta: p.publishedAt,
          }))}
        />
      </section>
      
    </main>
  )
}
