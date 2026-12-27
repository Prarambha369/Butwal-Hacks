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

export default function ContactPage() {
  return (
    <main className="min-h-dvh bg-background">
      <section className="mx-auto max-w-3xl px-4 py-8 sm:py-16">
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Contact" }]} />
        <h1 className="text-4xl sm:text-5xl font-bold font-heading tracking-tight text-primary">Get In Touch</h1>
        <p className="mt-3 mb-8 text-base sm:text-lg text-secondary">
          Questions, volunteering, sponsorship or press: write to us here.
        </p>
        {/* ?topic=general|volunteer|sponsor|press picks the topic */}
        <Suspense fallback={<div className="min-h-[38rem]" />}>
          <EnhancedContactForm />
        </Suspense>
      </section>

      <section className="mx-auto max-w-3xl px-4 py-8" aria-labelledby="contact-inboxes">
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

      <section className="mx-auto max-w-3xl px-4 py-8" aria-labelledby="contact-faq">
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

      <section className="mx-auto max-w-3xl px-4 pt-8 pb-16" aria-labelledby="contact-office">
        <h2 id="contact-office" className="text-2xl font-bold text-primary">Where we are</h2>
        <p className="mt-3 text-secondary">
          Our office is at Shankarnagar-2, Tilottama, Rupandehi, Lumbini Province, Nepal. Events take place at partner
          venues announced on each event&apos;s page.
        </p>
        <Link href="/events" className="bh-btn-secondary mt-5 text-sm">
          See upcoming events
        </Link>
      </section>
    </main>
  )
}


