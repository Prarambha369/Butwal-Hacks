import type { Metadata } from "next"
import Link from "next/link"
import Breadcrumbs from "@/components/breadcrumbs"
import { buildPageMetadata } from "@/lib/seo"
import { ComingSoon } from "@/components/ui/coming-soon"

export const dynamic = "force-static";

export const metadata: Metadata = buildPageMetadata({
  title: "Transparency and Governance Model",
  description:
    "How Butwal Hacks is structured, who decides, and which policies are in force. The governance model is being documented and will be published here.",
  path: "/governance",
})

/**
 * There is no ratified board, charter, or decision process to publish yet.
 * This page says so instead of listing names or structures that do not exist.
 */
export default function GovernancePage() {
  return (
    <main className="min-h-dvh bg-background text-primary">
      <section className="mx-auto max-w-3xl px-4 py-8 sm:py-16">
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Governance" }]} />
        <div className="mt-4 sm:mt-8">
          <ComingSoon
            title="Governance is being written down"
            description="We are turning how Butwal Hacks actually runs into a published charter: who holds which decision, what a maintainer can approve alone, and how a member can challenge a call. Until that is ratified there is nothing official to show."
            planned={[
              "A charter covering the organisation, its officers, and their limits.",
              "A decision record for policy and budget changes.",
              "The code of conduct and its enforcement process.",
              "Term lengths, elections, and removal rules.",
            ]}
            status="No board, officer list, or charter is in force on this page."
            mascot="reading"
          >
            <div className="mt-6 flex flex-wrap items-center gap-2">
              <Link href="/policies" prefetch={false} className="bh-btn-primary text-sm">
                All policies
              </Link>
              <Link href="/transparency" prefetch={false} className="bh-btn-secondary text-sm">
                Financial transparency
              </Link>
              <Link href="/contact" prefetch={false} className="bh-btn-ghost text-sm">
                Contact us
              </Link>
            </div>
          </ComingSoon>
        </div>

        <p className="mx-auto mt-10 max-w-3xl text-sm leading-relaxed text-muted-foreground">
          The documents that <em>are</em> in force live in{" "}
          <Link href="/legal/terms" className="font-semibold text-primary-red hover:underline">
            Terms
          </Link>
          ,{" "}
          <Link href="/policies/privacy" className="font-semibold text-primary-red hover:underline">
            Privacy
          </Link>
          , and{" "}
          <Link href="/cookie-policy" className="font-semibold text-primary-red hover:underline">
            Cookies
          </Link>
          . Anything not linked from there is not policy.
        </p>
      </section>
    </main>
  )
}
