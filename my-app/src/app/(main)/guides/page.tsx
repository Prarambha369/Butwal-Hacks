import type { Metadata } from "next";
import Link from "next/link";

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
  { title: "Learning resources", body: "Free places to learn to code.", href: "/learn" },
  { title: "Mentor directory", body: "Developers who volunteer for short 1:1 chats.", href: "/mentors" },
];

export default function GuidesPage() {
  return (
    <main className="min-h-dvh bg-background">
      <section className="mx-auto max-w-4xl px-4 py-8 sm:py-16">
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Guides" }]} />
        <h1 className="text-4xl sm:text-5xl font-bold font-heading tracking-tight text-primary">
          Guides
        </h1>
        <p className="mt-2 mb-5 text-muted-foreground">New to hackathons? Start here.</p>

        <div className="grid gap-4">
          {guides.map((guide) => (
            <Link
              prefetch={false}
              key={guide.href}
              href={guide.href}
              className="group rounded-xl border border-border bg-surface p-4 transition-colors sm:p-6 hover:border-primary-red/40"
            >
              <h2 className="text-lg sm:text-xl font-bold text-primary mb-2 group-hover:text-primary-red transition-colors">
                {guide.title}
              </h2>
              <p className="text-muted-foreground mb-4">{guide.description}</p>
              <span className="bh-btn-primary text-sm">Read the first hackathon guide</span>
            </Link>
          ))}
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          Some events need a full team, so check the event page before you register. Last updated: 27 December 2026
        </p>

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
