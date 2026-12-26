export const dynamic = "force-static";

import type { Metadata } from "next"
import Link from "next/link"
import { buildPageMetadata } from "@/lib/seo"
import { ExternalLink } from "lucide-react"
import Breadcrumbs from "@/components/breadcrumbs"

export const metadata: Metadata = buildPageMetadata({
  title: "Learn to Build: Your First Hackathon and Free Courses",
  description: "New to hackathons? Read the first hackathon guide, then learn web development for free with the resources we recommend to students in Lumbini.",
  path: "/learn",
})

const REPO = "https://github.com/Prarambha369/Butwal-Hacks"

const resources = [
  { name: "freeCodeCamp", description: "Learn to code with free tutorials.", href: "https://www.freecodecamp.org/" },
  { name: "MDN Web Docs", description: "Web development reference from the MDN team.", href: "https://developer.mozilla.org/" },
  { name: "The code of this website", description: "Open source on GitHub. Read how it is built.", href: REPO },
]

const HEADING = "text-2xl font-bold font-heading text-primary"
const TEXT_LINK = "inline-flex min-h-[44px] items-center font-semibold text-primary underline underline-offset-4 hover:text-primary-red"

/**
 * Learn hub: /resources and /docs redirect to #resources and #guides here, so
 * both anchors stay. Docs subpages (/docs/engineering/*) stay where they are.
 */
export default function LearnPage() {
  return (
    <main className="min-h-dvh bg-background">
      <div className="mx-auto max-w-4xl px-4 py-8 sm:py-16">
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Learn" }]} />
        <h1 className="text-4xl sm:text-5xl font-bold font-heading tracking-tight text-primary">Learn</h1>
        <p className="mt-3 max-w-2xl text-base sm:text-lg text-secondary">
          Never been to a hackathon? Start with our guide. You do not need to know how to code.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <Link prefetch={false} href="/guides/how-to-join-a-hackathon-in-nepal" className="bh-btn-primary text-sm">
            Read the first hackathon guide
          </Link>
          <Link prefetch={false} href="/join" className="bh-btn-ghost text-sm">
            How joining works, in short
          </Link>
        </div>

        <section id="resources" className="mt-14 scroll-mt-24">
          <h2 className={HEADING}>Learn to code for free</h2>
          <ul className="mt-5 divide-y divide-border rounded-xl border border-border bg-surface">
            {resources.map((r) => (
              <li key={r.href}>
                <a
                  href={r.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-4 p-4 transition-colors hover:bg-surface-hover"
                >
                  <span>
                    <span className="block font-semibold text-primary">{r.name}</span>
                    <span className="mt-1 block text-sm text-secondary">{r.description}</span>
                  </span>
                  <ExternalLink className="h-5 w-5 shrink-0 text-secondary" aria-hidden="true" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-secondary">
            Know a guide that helped you?{" "}
            <Link prefetch={false} href="/contact" className={TEXT_LINK}>
              Share it with us
            </Link>
          </p>
        </section>

        <section id="guides" className="mt-14 scroll-mt-24">
          <h2 className={HEADING}>Help build our website</h2>
          <p className="mt-3 max-w-2xl text-secondary">
            These two are for people who want to work on the code of butwalhacks.com. You do not need them for a
            hackathon.
          </p>
          <ul className="mt-3">
            <li>
              <Link prefetch={false} href="/docs/engineering/environment-setup" className={TEXT_LINK}>
                Set up the code on your computer
              </Link>
            </li>
            <li>
              <a href={`${REPO}/blob/main/.github/CONTRIBUTING.md`} target="_blank" rel="noopener noreferrer" className={TEXT_LINK}>
                How to contribute, on GitHub
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
          </ul>
        </section>
      </div>
    </main>
  )
}
