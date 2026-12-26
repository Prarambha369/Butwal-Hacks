export const revalidate = 300;

import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { Mail } from "lucide-react"
import { buildPageMetadata } from "@/lib/seo"
import { SPONSOR_GETS, SPONSOR_NEEDS, SPONSOR_PROPOSAL_MAILTO } from "@/lib/constants"
import { PROMO_CONTEXT_LINE } from "@/lib/promo-popup"
import SponsorsSection from "@/components/sponsor/sponsors-section"

export const metadata: Metadata = buildPageMetadata({
  title: "Sponsor Student Hackathons in Nepal",
  description:
    "Sponsor Butwal Hacks and reach student builders in Lumbini. We are looking for sponsors for CyberUtsav 3.0 Lumbini. Email us for the proposal.",
  path: "/support",
})

const HEADING = "text-2xl font-bold font-heading tracking-tight text-primary sm:text-3xl"
const TEXT_LINK = "font-semibold text-primary underline underline-offset-4 hover:text-primary-red"

function AskForProposal() {
  return (
    <div className="mt-5 flex flex-wrap items-center gap-2">
      <a href={SPONSOR_PROPOSAL_MAILTO} className="bh-btn-primary text-sm">
        <Mail className="h-4 w-4" aria-hidden="true" />
        Email us for the proposal
      </a>
      <Link href="/contact?topic=sponsor" className="bh-btn-ghost text-sm">
        Use the contact form
      </Link>
    </div>
  )
}

export default function SupportPage() {
  return (
    <main className="min-h-dvh bg-background text-primary">
      <div className="mx-auto max-w-4xl space-y-14 px-4 py-8 sm:space-y-16 sm:py-16">
        <section>
          <h1 className="text-4xl font-bold font-heading leading-tight tracking-tight text-primary sm:text-5xl">
            Sponsor CyberUtsav 3.0 Lumbini
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-secondary sm:mt-5 sm:text-lg">
            A free hackathon for up to 150 students, {PROMO_CONTEXT_LINE.replace(" · ", " at ")}.
          </p>
          <AskForProposal />
        </section>

        <div className="grid gap-10 sm:grid-cols-2">
          <section>
            <h2 className={HEADING}>What we need</h2>
            <p className="mt-3 leading-relaxed text-secondary">{SPONSOR_NEEDS}</p>
          </section>
          <section>
            <h2 className={HEADING}>What you get</h2>
            <p className="mt-3 leading-relaxed text-secondary">{SPONSOR_GETS}</p>
          </section>
        </div>

        <section>
          <h2 className={HEADING}>What we have already run</h2>
          {/* A published gallery photo. If it is ever taken down there, replace it here too. */}
          <Image
            src="https://res.cloudinary.com/rs6xky5b/image/upload/hackday-butwal/img_5234.jpg"
            alt="Teams of students working on laptops around tables in the hall at HackDay Butwal"
            width={1920}
            height={1280}
            sizes="(min-width: 896px) 864px, 100vw"
            className="mt-5 aspect-[16/9] w-full rounded-xl object-cover object-top"
          />
          <div className="mt-6 grid gap-8 sm:grid-cols-2">
            <div>
              <h3 className="text-lg font-bold text-primary">HackDay Butwal, 17 January 2026</h3>
              <p className="mt-2 leading-relaxed text-secondary">
                A free one-day hackathon at Lumbini World School and an official Major League Hacking (MLH) event. Teams
                submitted 16 projects.{" "}
                <Link href="/events/hackday-butwal" className={TEXT_LINK}>
                  See HackDay Butwal
                </Link>
              </p>
            </div>
            <div>
              <h3 className="text-lg font-bold text-primary">Daydream Butwal, 10–12 October 2025</h3>
              <p className="mt-2 leading-relaxed text-secondary">
                Our first event: a game jam for high school students at Arambha Resort, Butwal.{" "}
                <Link href="/events/daydream-butwal" className={TEXT_LINK}>
                  See Daydream Butwal
                </Link>
              </p>
            </div>
          </div>
        </section>

        {/* Older links point at #mission. */}
        <section id="mission" className="scroll-mt-24">
          <h2 className={HEADING}>Who we are</h2>
          <p className="mt-3 max-w-2xl leading-relaxed text-secondary">
            We&apos;re a youth-led nonprofit. Formal registration in Nepal is underway.{" "}
            <Link href="/about" className={TEXT_LINK}>
              About Butwal Hacks
            </Link>
          </p>
        </section>
      </div>

      <SponsorsSection />

      <section className="border-t border-border py-12 sm:py-16">
        <div className="mx-auto max-w-4xl px-4">
          <h2 className={HEADING}>Want to sponsor?</h2>
          <p className="mt-3 max-w-2xl leading-relaxed text-secondary">We will send you the proposal by email.</p>
          <AskForProposal />
        </div>
      </section>
    </main>
  )
}
