import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"

import Breadcrumbs from "@/components/breadcrumbs"
import LiveStatsCounter from "@/components/home/live-stats-counter"
import { buildPageMetadata } from "@/lib/seo"

export const dynamic = "force-static";

export const metadata: Metadata = buildPageMetadata({
  title: "About Our Student-Run Tech Nonprofit",
  description:
    "Learn about Butwal Hacks, a nonprofit initiative focused on practical technology learning and community mentorship.",
  path: "/about",
})

const HEADING = "text-2xl sm:text-3xl font-bold font-heading tracking-tight text-primary"

/** One list instead of three sections saying the same: "How we work", "Transparency" and the philosophy. */
const PRINCIPLES = [
  {
    title: "Student-run",
    body: "Students lead, build, and teach. Young people are contributors now, not \u201Cfuture contributors\u201D.",
  },
  {
    title: "Community-funded",
    body: "No salaries. Money left after an event is saved for the next one.",
  },
  {
    title: "Build-first",
    body: "We ship projects, not slide decks. Every event ends with something real you can show.",
  },
  {
    title: "Honest about where we are",
    body: "We clearly label what is active, what is planned, and what is still a proposal. We do not inflate impact claims.",
  },
  {
    title: "Easy to join in",
    body: "We write plainly and document what we do, so new members can take part without needing permission from gatekeepers.",
  },
];

export default function AboutPage() {
  return (
    <main className="min-h-dvh bg-background">
      <div className="mx-auto max-w-4xl space-y-14 px-4 py-8 sm:py-16">
        <section>
          <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "About" }]} />
          <h1 className="text-4xl sm:text-5xl font-bold font-heading tracking-tight text-primary">About Butwal Hacks</h1>
          <p className="mt-3 max-w-2xl text-base sm:text-lg text-secondary">
            We run free hackathons, workshops, and project-based learning programs for students across Lumbini Province, Nepal.
            No fees. No experience required. Just people who show up to build.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <Link prefetch={false} href="/events" className="bh-btn-primary text-sm">
              See upcoming events
            </Link>
            <Link prefetch={false} href="/support" className="bh-btn-ghost text-sm">
              Become a sponsor
            </Link>
          </div>
        </section>

        <section className="grid items-start gap-8 md:grid-cols-2">
          <div>
            <h2 className={HEADING}>Our story</h2>
            <p className="mt-3 text-secondary leading-relaxed">
              Prarambha Bashyal founded Butwal Hacks in Butwal in 2025. Rabin Chudali and Hardik Chapagain later joined as co-founders.
              Our first event, Daydream Butwal, ran on October 10–12, 2025 at Arambha Resort, Butwal.
            </p>
            <h2 className={`mt-10 ${HEADING}`}>Mission</h2>
            <p className="mt-3 text-secondary leading-relaxed">
              Give every young technologist in Nepal a way to prove what they can build: a verified identity, a portfolio they own, and a community that shows up.
            </p>
          </div>
          <figure>
            {/* A selfie, so a_hflip makes the text on the shirts readable. The caption is for the flipped picture. */}
            <Image
              src="https://res.cloudinary.com/rs6xky5b/image/upload/a_hflip/grp-pic_krbvrs.jpg"
              alt="Prarambha Bashyal, Rabin Chudali and Hardik Chapagain, the founders of Butwal Hacks"
              width={640}
              height={640}
              sizes="(min-width: 768px) 416px, 100vw"
              className="aspect-square w-full rounded-xl"
            />
            <figcaption className="mt-3 text-sm text-secondary">
              From left: Prarambha Bashyal, Rabin Chudali and Hardik Chapagain
            </figcaption>
          </figure>
        </section>

        {/* /philosophy and older links point at #philosophy. */}
        <section id="philosophy" className="scroll-mt-24">
          <h2 className={HEADING}>How we work</h2>
          <dl className="mt-5 grid gap-x-10 gap-y-6 sm:grid-cols-2">
            {PRINCIPLES.map((p) => (
              <div key={p.title}>
                <dt className="font-bold text-primary">{p.title}</dt>
                <dd className="mt-1 leading-relaxed text-secondary">{p.body}</dd>
              </div>
            ))}
            <div>
              <dt className="font-bold text-primary">Open source</dt>
              <dd className="mt-1 leading-relaxed text-secondary">
                The code of this website is public.{" "}
                <a
                  href="https://github.com/Prarambha369/Butwal-Hacks"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-primary underline underline-offset-4 hover:text-primary-red"
                >
                  See it on GitHub
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </dd>
            </div>
          </dl>
        </section>
      </div>

      {/* Live platform metrics from the database */}
      <LiveStatsCounter />

    </main>
  )
}
