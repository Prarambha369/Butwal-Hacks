import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";

import Breadcrumbs from "@/components/breadcrumbs";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Hackathon Guides for Students in Nepal",
  description: "Free guides for students in Nepal: how to find and join your first hackathon, what to bring, how teams form, and where to go next after build day.",
  path: "/guides",
});

const guides = [
  {
    title: "How to Join a Hackathon in Nepal",
    description: "Step-by-step guide to finding, registering, and joining your first free hackathon in Nepal.",
    href: "/guides/how-to-join-a-hackathon-in-nepal",
  },
];

const NEXT_STEPS = [
  { title: "Upcoming events", body: "Dates, venues and registration links for the next hackathons.", href: "/events" },
  { title: "Joining in short", body: "The one-page version: register, show up, build.", href: "/join" },
  { title: "Hackathon rules", body: "Eligibility, AI tools, submission, judging and prizes.", href: "/policies/hackathon-rules" },
  { title: "Code of Conduct", body: "The behaviour standard for every Butwal Hacks space.", href: "/policies/code-of-conduct" },
  { title: "Learning resources", body: "Environment setup, docs and code examples to practise with.", href: "/learn" },
  { title: "Mentor directory", body: "Developers who volunteer for short 1:1 chats.", href: "/mentors" },
];

export default function GuidesPage() {
  return (
    <main className="min-h-dvh bg-background">
      <section className="mx-auto max-w-4xl px-4 py-14 sm:py-16">
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Guides" }]} />
        <div className="flex items-start gap-4 mb-6">
          <div className="p-3 rounded-lg bg-primary-red/10 shrink-0">
            <BookOpen className="w-6 h-6 text-primary-red" />
          </div>
          <div>
            <h1 className="text-4xl sm:text-5xl font-bold font-heading tracking-tight text-primary">
              Guides
            </h1>
            <p className="mt-2 text-muted-foreground">
              Resources to help you get started with hackathons and tech in Nepal.
            </p>
            <p className="mt-1 text-xs font-mono text-muted-foreground">
              Last updated: 2026-10-29
            </p>
          </div>
        </div>

        <div className="grid gap-4">
          {guides.map((guide) => (
            <Link
              prefetch={false}
              key={guide.href}
              href={guide.href}
              className="group rounded-xl border border-border bg-surface p-6 transition-colors hover:border-primary-red/40"
            >
              <h2 className="text-xl font-bold text-primary mb-2 group-hover:text-primary-red transition-colors">
                {guide.title}
              </h2>
              <p className="text-muted-foreground mb-4">{guide.description}</p>
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary-red">
                Read guide
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>

        <section className="mt-12" aria-labelledby="guide-steps">
          <h2 id="guide-steps" className="text-2xl font-bold text-primary">
            What the first-hackathon guide covers
          </h2>
          <p className="mt-3 text-muted-foreground">
            The guide walks a complete beginner from &ldquo;what is a
            hackathon?&rdquo; to demo time in four steps:
          </p>
          <ol className="mt-4 list-decimal space-y-3 pl-6 text-muted-foreground">
            <li>
              <strong className="text-primary">Find a hackathon.</strong> Look for
              free, beginner-friendly events: Butwal Hacks runs hackathons,
              mini-hackathons and game jams across Lumbini Province.
            </li>
            <li>
              <strong className="text-primary">Register for free.</strong> There
              are no fees and no hidden costs, and registering gets you event
              updates and team matching.
            </li>
            <li>
              <strong className="text-primary">Find a team, or come solo.</strong>{" "}
              Many first-timers arrive alone and team up at the event. Teams that
              mix designers, developers and idea people often build the best
              projects.
            </li>
            <li>
              <strong className="text-primary">Show up and build.</strong> Attend
              the kickoff, ask mentors when you are stuck, ship something small
              and present it at demo time.
            </li>
          </ol>
        </section>

        <section className="mt-12" aria-labelledby="guide-audience">
          <h2 id="guide-audience" className="text-2xl font-bold text-primary">
            Who these guides are for
          </h2>
          <p className="mt-3 text-muted-foreground">
            Students in Nepal who have never been to a hackathon, and anyone who
            is unsure whether they are &ldquo;technical enough&rdquo; to join.
            You do not need coding experience: people come from design, writing,
            hardware and business too, and mentors are on hand at every Butwal
            Hacks event. Food, internet, the venue and mentorship are provided,
            so the main thing to bring is a laptop and a charger.
          </p>
        </section>

        <section className="mt-12" aria-labelledby="guide-next">
          <h2 id="guide-next" className="text-2xl font-bold text-primary">
            Where to go next
          </h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {NEXT_STEPS.map((l) => (
              <li key={l.href}>
                <Link
                  prefetch={false}
                  href={l.href}
                  className="block rounded-xl border border-border bg-surface p-4 transition-colors hover:border-primary-red/40"
                >
                  <span className="font-semibold text-primary">{l.title}</span>
                  <span className="mt-1 block text-sm text-muted-foreground">{l.body}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </section>
    </main>
  );
}
