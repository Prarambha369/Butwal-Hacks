export const dynamic = "force-static";

import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import Breadcrumbs from "@/components/breadcrumbs"
import { EnhancedContactForm } from "@/components/enhanced-contact-form"
import { buildPageMetadata } from "@/lib/seo"

export const metadata: Metadata = buildPageMetadata({
  title: "Contact Us: Volunteer, Sponsor or Ask",
  description: "Contact Butwal Hacks about volunteering, sponsorship, press, or anything else. Send the form or email contact@butwalhacks.com.",
  path: "/contact",
})

/** Mirrors the topics in EnhancedContactForm (components/enhanced-contact-form.tsx). */
const CONTACT_TOPICS = [
  { title: "General question", body: "Anything about Butwal Hacks, our events or this site. Ask what you want to ask; there is no wrong question." },
  { title: "Volunteering", body: "Give your time and skills to a student-run nonprofit. Tell us what you are good at and how much time you can give." },
  { title: "Sponsorship", body: "Back a free hackathon for students in Lumbini. Tell us about your organization and what you want to support." },
  { title: "Press", body: "Writing about student tech in Nepal? Include your outlet, your deadline and what you need from us." },
]

export default function ContactPage() {
  return (
    <main className="min-h-dvh bg-background">
      
      <section className="mx-auto max-w-6xl px-4 py-14 sm:py-16">
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Contact" }]} />
        <h1 className="text-5xl sm:text-6xl font-black font-heading tracking-tight text-primary">
          Get In Touch
        </h1>
        <p className="mt-5 text-lg text-secondary">
          Have any questions or want to collaborate? We&apos;d love to hear from you. Reach out and let&apos;s build something amazing together.
        </p>
      </section>

      {/* Enhanced Contact Form (?topic=general|volunteer|sponsor|press) */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <Suspense>
          <EnhancedContactForm />
        </Suspense>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-8" aria-labelledby="contact-topics">
        <h2 id="contact-topics" className="text-2xl font-bold text-primary">
          What you can contact us about
        </h2>
        <p className="mt-3 max-w-3xl text-secondary">
          Pick a topic in the form so your message reaches the right person.
          Each topic asks for a little context up front, which saves a round of
          back-and-forth.
        </p>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2">
          {CONTACT_TOPICS.map((t) => (
            <li key={t.title} className="rounded-xl border border-border bg-surface p-5">
              <h3 className="font-bold text-primary">{t.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{t.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-8" aria-labelledby="contact-inboxes">
        <h2 id="contact-inboxes" className="text-2xl font-bold text-primary">
          Prefer email? Use the right inbox
        </h2>
        <ul className="mt-4 max-w-3xl space-y-3 text-secondary">
          <li>
            <strong className="text-primary">General questions, sponsorship, press and legal notices:</strong>{" "}
            <a href="mailto:contact@butwalhacks.com" className="font-semibold text-primary-red hover:underline">contact@butwalhacks.com</a>
          </li>
          <li>
            <strong className="text-primary">Privacy, data requests and security reports:</strong>{" "}
            <a href="mailto:tech@butwalhacks.com" className="font-semibold text-primary-red hover:underline">tech@butwalhacks.com</a>
          </li>
          <li>
            <strong className="text-primary">Code of conduct or suspected cheating reports:</strong>{" "}
            <a href="mailto:conduct@butwalhacks.com" className="font-semibold text-primary-red hover:underline">conduct@butwalhacks.com</a>
            . Reports are handled discreetly; see the{" "}
            <Link href="/policies/code-of-conduct" className="font-semibold text-primary-red hover:underline">Code of Conduct</Link>{" "}
            and the{" "}
            <Link href="/policies/cheating-response" className="font-semibold text-primary-red hover:underline">Cheating Response</Link>{" "}
            guide.
          </li>
          <li>
            <strong className="text-primary">Appeals of an enforcement decision:</strong>{" "}
            <a href="mailto:legal@butwalhacks.com" className="font-semibold text-primary-red hover:underline">legal@butwalhacks.com</a>
          </li>
        </ul>
        <p className="mt-4 max-w-3xl text-secondary">
          Rather chat?{" "}
          <a href="https://discord.butwalhacks.com" className="font-semibold text-primary-red hover:underline">Join our Discord</a>.
        </p>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-8" aria-labelledby="contact-faq">
        <h2 id="contact-faq" className="text-2xl font-bold text-primary">Before you write</h2>
        <div className="mt-4 max-w-3xl space-y-5 text-secondary">
          <div>
            <h3 className="font-bold text-primary">What happens to my message?</h3>
            <p className="mt-1">
              The form emails your name, email address, topic, subject and
              message to contact@butwalhacks.com and posts a copy to our
              team&apos;s Slack. The message itself is not stored in our
              database. The{" "}
              <Link href="/policies/privacy" className="font-semibold text-primary-red hover:underline">Privacy Policy</Link>{" "}
              has the details.
            </p>
          </div>
          <div>
            <h3 className="font-bold text-primary">Can I register for an event here?</h3>
            <p className="mt-1">
              No. Registration happens through each event&apos;s own page. Start
              from the{" "}
              <Link href="/events" className="font-semibold text-primary-red hover:underline">events list</Link>
              , or read{" "}
              <Link href="/guides/how-to-join-a-hackathon-in-nepal" className="font-semibold text-primary-red hover:underline">how to join a hackathon in Nepal</Link>{" "}
              if it is your first one.
            </p>
          </div>
          <div>
            <h3 className="font-bold text-primary">I want to sponsor an event. Where do I start?</h3>
            <p className="mt-1">
              Read the{" "}
              <Link href="/support" className="font-semibold text-primary-red hover:underline">sponsor page</Link>
              , then choose &ldquo;Sponsorship&rdquo; in the form
              and tell us about your organization and what you want to support.
            </p>
          </div>
        </div>
      </section>

      <section className="relative my-20 w-full overflow-hidden rounded-xl border border-border bg-surface p-8 md:p-12">
        <div className="mx-auto max-w-2xl text-center space-y-4">
          <h3 className="text-2xl font-bold text-primary">Visit Us in Butwal</h3>
          <p className="text-muted-foreground">
            We have no office. We meet at hackathons, workshops, and meetups
            across Rupandehi District and Lumbini Province. The fastest way to
            find us is the next event.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link href="/events" className="bh-btn-primary text-sm">
              See upcoming events
            </Link>
            <Link href="/explore" className="bh-btn-secondary text-sm">
              Join the community
            </Link>
          </div>
        </div>
      </section>

      
    </main>
  )
}


