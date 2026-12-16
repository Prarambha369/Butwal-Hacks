export const revalidate = 300;

import type { Metadata } from "next"
import Link from "next/link"
import { BarChart3, Mail, MapPin, Target, ShieldCheck, UsersRound } from "lucide-react"
import { buildPageMetadata } from "@/lib/seo"
import { SPONSOR_EMAIL, SPONSOR_PROPOSAL_MAILTO } from "@/lib/constants"
import { getPublicOpportunities } from "@/lib/public-reads/opportunities"
import OpportunitySections, { type OpportunityWithSponsor } from "@/components/sponsor/opportunity-sections"
import SponsorsSection from "@/components/sponsor/sponsors-section"

export const metadata: Metadata = buildPageMetadata({
  title: "Sponsor Prospectus for Student Hackathons",    description:
    "Sponsor Butwal Hacks and reach student builders in Lumbini. Community, silver, gold and platinum tiers with resume access, workshop slots and open finances.",
  path: "/support",
})

const metrics = [
  {
    icon: UsersRound,
    iconClass: "text-primary-red",
    value: "Growing",
    label: "Student Builders",
    note: "Students and young developers building real projects across Lumbini Province.",
  },
  {
    icon: Target,
    iconClass: "text-status-blue",
    value: "Real",
    label: "Projects That Matter",
    note: "MVPs addressing local challenges in education, tourism, and civic life.",
  },
  {
    icon: MapPin,
    iconClass: "text-status-green",
    value: "Local",
    label: "Community Roots",
    note: "Deep engagement across Butwal, Bhairahawa, and surrounding Lumbini corridor communities.",
  },
]

export default async function SupportPage() {
  // Live listings feed the opportunities section below (migrated from
  // /opportunities — one sponsor action page).
  const [jobsResult, bountiesResult] = await Promise.all([
    getPublicOpportunities({ is_bounty: false }),
    getPublicOpportunities({ is_bounty: true }),
  ]);
  const jobs = (jobsResult.data ?? []) as OpportunityWithSponsor[];
  const bounties = (bountiesResult.data ?? []) as OpportunityWithSponsor[];

  return (
    <main className="min-h-dvh bg-background text-primary">
      

      <section className="border-b border-border px-4 py-14 sm:py-16">
        <div className="mx-auto grid max-w-6xl items-center gap-8 lg:grid-cols-[1.05fr_1fr]">
          <div>
            <p className="inline-flex rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-primary">
              Sponsors wanted: CyberUtsav 3.0 Lumbini
            </p>
            <h1 className="mt-5 text-5xl font-bold font-heading leading-[0.95] tracking-tight text-primary sm:text-6xl">
              Sponsor <span className="text-primary">Student Builders</span> in Nepal
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-secondary sm:text-lg">
              Building youth-driven tech across Lumbini. Butwal Hacks is a district-led initiative connecting sponsors
              with top student talent building software that solves real local problems.
            </p>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-secondary sm:text-lg">
              Right now we are looking for sponsors for CyberUtsav 3.0 Lumbini, 15–17 January 2027.{" "}
              <Link href="/partners#donors" className="font-semibold text-primary-red hover:underline">
                See what we need
              </Link>
              .
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a
                href={SPONSOR_PROPOSAL_MAILTO}
                className="bh-btn-primary text-sm"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
                Email us for the proposal
              </a>
              <Link
                href="#tiers"
                className="rounded-lg border border-border bg-surface px-5 py-2.5 text-sm font-semibold text-primary transition-colors hover:bg-surface/50"
              >
                Learn More
              </Link>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-surface p-4">
            <div className="rounded-xl border border-border bg-surface/50 p-6">
              <p className="text-sm font-semibold text-secondary">Institutional Sponsorship</p>
              <p className="mt-2 text-sm text-secondary">Part of the 77 Hacks vision: tech opportunity in every district, starting with young people.</p>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-border bg-background p-3">
                  <p className="text-xs uppercase tracking-wide text-secondary">Focus</p>
                  <p className="mt-1 text-xl font-bold text-primary">Student builders</p>
                </div>
                <div className="rounded-lg border border-border bg-background p-3">
                  <p className="text-xs uppercase tracking-wide text-secondary">Active Programs</p>
                  <p className="mt-1 text-xl font-bold text-primary">Hackathon · GameJam</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-border px-4 py-14 sm:py-16">
        <div className="mx-auto max-w-4xl text-center">
          <h2 className="text-4xl font-bold font-heading tracking-tight text-primary">The Mission</h2>
          <p className="mx-auto mt-5 max-w-3xl text-base leading-relaxed text-secondary sm:text-lg">
            Butwal Hacks is part of the 77 Hacks vision: technology excellence in every district of Nepal. We believe
            talent is distributed evenly, but opportunity is not.
          </p>
          <p className="mx-auto mt-4 max-w-3xl text-base leading-relaxed text-secondary sm:text-lg">
            Sponsorship turns potential into skill: mentorships, programs, and community infrastructure
            that students actually use.
          </p>
        </div>
      </section>

      <section className="border-b border-border px-4 py-14 sm:py-16">
        <div className="mx-auto max-w-6xl">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-4xl font-bold font-heading tracking-tight text-primary">Audience &amp; Impact</h2>
              <p className="mt-2 max-w-2xl text-sm text-secondary">
                Our reach across Lumbini directly connects sponsors with high-intent technical talent.
              </p>
            </div>
            <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-primary">
              <BarChart3 className="h-3.5 w-3.5" /> Live impact tracker
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {metrics.map((metric) => {
              const Icon = metric.icon
              return (
                <article key={metric.label} className="rounded-xl border border-border bg-surface p-6">
                  <Icon className={`h-5 w-5 ${metric.iconClass}`} />
                  <p className="mt-3 text-5xl font-bold font-heading leading-none text-primary">{metric.value}</p>
                  <h3 className="mt-2 text-base font-semibold text-primary">{metric.label}</h3>
                  <p className="mt-3 text-sm text-secondary">{metric.note}</p>
                </article>
              )
            })}
          </div>
        </div>
      </section>

      <section id="tiers" className="border-b border-border px-4 py-14 sm:py-16">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-center text-4xl font-bold font-heading tracking-tight text-primary">Partnership Tiers</h2>
          <p className="mx-auto mt-2 max-w-3xl text-center text-sm text-secondary">
            Four partnership levels — from logo placement to main stage keynote.
          </p>
          <div
            className="mt-8 overflow-x-auto rounded-xl border border-border bg-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-red"
            role="region"
            aria-label="Partnership tiers comparison"
            tabIndex={0}
          >
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-border bg-surface text-secondary">
                <tr>
                  <th className="px-4 py-3 font-semibold">Benefit</th>
                  <th className="px-4 py-3 font-semibold">Community</th>
                  <th className="px-4 py-3 font-semibold">Silver</th>
                  <th className="px-4 py-3 font-semibold">Gold</th>
                  <th className="px-4 py-3 font-semibold">Platinum</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-secondary">
                <tr>
                  <td className="px-4 py-3 font-medium text-primary">Logo Placement</td>
                  <td className="px-4 py-3">Website</td>
                  <td className="px-4 py-3">Web + Banners</td>
                  <td className="px-4 py-3">Web + Banners + Swag</td>
                  <td className="px-4 py-3">All Primary Channels</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-primary">Recruitment Access</td>
                  <td className="px-4 py-3">—</td>
                  <td className="px-4 py-3 text-primary">Resume Database</td>
                  <td className="px-4 py-3 text-primary">On-site Interviews</td>
                  <td className="px-4 py-3 text-primary">Priority Hiring Desk</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-primary">Workshop Rights</td>
                  <td className="px-4 py-3">—</td>
                  <td className="px-4 py-3">—</td>
                  <td className="px-4 py-3">1 Workshop Session</td>
                  <td className="px-4 py-3">Main Stage Keynote</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-primary">Brand Integration</td>
                  <td className="px-4 py-3">None</td>
                  <td className="px-4 py-3">Social Media</td>
                  <td className="px-4 py-3">Social + Swag</td>
                  <td className="px-4 py-3 text-primary">Named Prize Category</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="border-b border-border px-4 py-10">
        <div className="mx-auto max-w-4xl rounded-xl border border-border bg-surface p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
                <ShieldCheck className="h-4 w-4 text-primary" />
                Transparency First
              </p>
              <p className="mt-2 text-sm text-secondary">
                We&apos;re a registered nonprofit. Every sponsor contribution is tracked and published in our
                annual public report.
              </p>
            </div>
            <Link
              href="/learn#resources"
              className="rounded-lg border border-border bg-background px-4 py-2 text-sm font-semibold text-primary transition-colors hover:bg-surface/50"
            >
              View Reports
            </Link>
          </div>
        </div>
      </section>

      <section className="px-4 py-14 sm:py-16">
        <div className="mx-auto max-w-4xl text-center">
          <h2 className="text-4xl font-bold font-heading tracking-tight text-primary">Talk to us about sponsoring</h2>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-secondary">
            Write to {SPONSOR_EMAIL} and we will send you the proposal. We are also open to custom partnerships,
            scholarships and hackathon tracks that fit your goals.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <a href={SPONSOR_PROPOSAL_MAILTO} className="bh-btn-primary text-sm">
              <Mail className="h-4 w-4" aria-hidden="true" />
              Email {SPONSOR_EMAIL}
            </a>
            <Link href="/contact?topic=sponsor" className="bh-btn-secondary text-sm">
              Use the contact form
            </Link>
          </div>
        </div>
      </section>

      <OpportunitySections bounties={bounties} jobs={jobs} />

      <SponsorsSection />

    </main>
  )
}
