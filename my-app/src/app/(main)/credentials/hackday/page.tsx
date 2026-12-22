import type { Metadata } from "next"
import Link from "next/link"
import Breadcrumbs from "@/components/breadcrumbs"
import { buildPageMetadata } from "@/lib/seo"

export const dynamic = "force-static";

export const metadata: Metadata = buildPageMetadata({
  title: "HackDay Butwal organizer credentials",
  description:
    "Organizer acknowledgement letters issued by Major League Hacking for HackDay Butwal, held on 17 January 2026.",
  path: "/credentials/hackday",
})

// The PDFs live in public/credentials/hackday/<slug>.pdf. Add a row here when
// a new letter arrives (Rabin Chudali's is still to come).
const LETTERS = [
  { slug: "prarambha-bashyal", name: "Prarambha Bashyal", role: "Lead organizer and main event lead" },
  { slug: "hardik-chapagain", name: "Hardik Chapagain", role: "Logistics lead" },
  { slug: "saksham-gyawali", name: "Saksham Gyawali", role: "Editor and designer" },
  { slug: "basanta-aryal", name: "Basanta Aryal", role: "Sponsorship lead" },
] as const

export default function HackDayCredentialsPage() {
  return (
    <main className="min-h-dvh bg-background text-primary">
      <section className="mx-auto max-w-3xl px-4 py-14 sm:py-16">
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "HackDay organizer credentials" }]} />
        <h1 className="mt-8 text-3xl font-bold font-heading tracking-tight sm:text-4xl">HackDay Butwal organizer credentials</h1>
        <p className="mt-4 leading-relaxed text-muted-foreground">
          Major League Hacking issued these letters to the organizers of{" "}
          <Link href="/events/hackday-butwal" className="font-semibold text-primary-red hover:underline">
            HackDay Butwal
          </Link>
          , held on 17 January 2026 at Lumbini World School, Tilottama.
        </p>
        <ul className="mt-8 divide-y divide-border border-y border-border">
          {LETTERS.map((letter) => (
            <li key={letter.slug} className="flex flex-wrap items-baseline justify-between gap-2 py-4">
              <div>
                <p className="font-semibold">{letter.name}</p>
                <p className="text-sm text-muted-foreground">{letter.role}</p>
              </div>
              <a
                href={`/credentials/hackday/${letter.slug}.pdf`}
                className="text-sm font-semibold text-primary-red hover:underline"
              >
                Letter (PDF)<span className="sr-only">, {letter.name}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </main>
  )
}
