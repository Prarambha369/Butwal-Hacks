export const dynamic = "force-static";

import type { Metadata } from "next"
import Link from "next/link"
import { buildPageMetadata } from "@/lib/seo"
import LegalDocumentLayout from "@/components/legal-document-layout"
import BreadcrumbJsonLd from "@/components/seo/breadcrumb-json-ld"
import CookieChoiceReset from "@/components/cookie-choice-reset"

export const metadata: Metadata = buildPageMetadata({
  title: "Cookie Notice: Cookies and Browser Storage",
  description:
    "The cookies and browser storage Butwal Hacks uses: no cookies unless you accept analytics, and none for advertising.",
  path: "/cookie-policy",
})

const linkClass = "text-primary-red underline hover:no-underline"
const tableClass = "w-full text-left text-xs border border-border"
const cellClass = "border border-border px-3 py-2 align-top"

function StorageTable({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className={tableClass}>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className={`${cellClass} font-semibold text-primary`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[0]}>
              {row.map((cell, i) => (
                <td key={i} className={cellClass}>
                  {i === 0 ? <code>{cell}</code> : cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/**
 * Public summary of `policies/COOKIE_POLICY.md` (the Cookie Notice). The
 * markdown governs; when one changes, change the other in the same PR. Every
 * key listed here is one the code actually reads or writes: grep for it
 * before adding or removing a row.
 */
export default function CookieNoticePage() {
  const sections = [
    {
      id: "summary",
      title: "1. Summary",
      content: (
        <p>
          We use as few cookies as possible, and none for advertising. The public website sets{" "}
          <strong>no cookies at all unless you accept analytics</strong>. Everything else is a
          preference saved in your own browser.
        </p>
      ),
    },
    {
      id: "what-are-cookies",
      title: "2. What cookies and browser storage are",
      content: (
        <p>
          Cookies are small files a website saves on your device so it can remember something
          between visits. Browser storage (<code>localStorage</code>) works in a similar way, but
          the value stays in your browser and is not sent to a server with every request. A
          first-party cookie is set by the site you are on; a third-party cookie by another
          company&rsquo;s service on that site.
        </p>
      ),
    },
    {
      id: "necessary",
      title: "3. Preference storage (no consent needed)",
      content: (
        <>
          <p>
            These stay in your browser, never leave your device, and do not identify you. They only
            do what you asked for.
          </p>
          <StorageTable
            head={["Key", "What it does", "How long"]}
            rows={[
              ["bh:cookie-consent", "Remembers whether you accepted or denied analytics", "Until you clear it or change your choice"],
              ["bh-theme", "Remembers light or dark mode", "Until you clear it"],
              ["bh-locale", "Remembers English or Nepali", "Until you clear it"],
              ["bh-calendar-view", "Remembers how you like the events calendar shown", "Until you clear it"],
              ["pwa-install-dismissed", "Remembers that you closed the “install this app” prompt", "Until you clear it"],
              ["bh:promo:cyberutsav-lumbini-2027", "Remembers that you have seen the CyberUtsav Lumbini registration card, so it shows only once", "Until you clear it (the card stops showing on 15 January 2027)"],
            ]}
          />
        </>
      ),
    },
    {
      id: "analytics",
      title: "4. Analytics (only with your consent)",
      content: (
        <>
          <StorageTable
            head={["Name", "Provider", "What it does", "How long"]}
            rows={[
              [
                "ph_<project key>_posthog and other ph_* storage",
                "PostHog",
                "A random identifier and session details, so we can count visits and see which pages people use",
                "Up to 1 year",
              ],
            ]}
          />
          <p>
            PostHog loads only after you press <strong>Accept</strong> on the cookie banner. If you
            press <strong>Deny</strong> or close the banner, it does not load and no analytics
            cookie is set. We use the data in aggregate to improve the site, never for advertising.
          </p>
        </>
      ),
    },
    {
      id: "contact-form",
      title: "5. The contact form",
      content: (
        <p>
          The contact form sets no cookies and saves nothing in your browser. Sending it posts your
          message to our contact service, which emails it to us. Our{" "}
          <Link href="/policies/privacy" className={linkClass}>Privacy Policy</Link> explains what
          happens to it.
        </p>
      ),
    },
    {
      id: "not-used",
      title: "6. What we do not use",
      content: (
        <ul className="list-disc space-y-1 pl-5">
          <li>No advertising, retargeting or cross-site tracking cookies</li>
          <li>No social media tracking pixels</li>
          <li>No session-replay recording on the public website</li>
          <li>No selling or sharing of cookie data with advertisers</li>
        </ul>
      ),
    },
    {
      id: "accounts",
      title: "7. When accounts return",
      content: (
        <>
          <p>
            The app (app.butwalhacks.com) is under maintenance until 26 December 2026. When it
            returns it also uses:
          </p>
          <StorageTable
            head={["Name", "Provider", "What it does"]}
            rows={[
              ["__session, __txn_*", "Auth0", "Keeps you signed in, and protects the sign-in redirect. Strictly necessary"],
              ["bh_signed_in", "Butwal Hacks", "Says only that you are signed in, so pages know whether to load your account. Strictly necessary"],
              ["bh:role-selected, bh:wizard-dismissed, bh:profile-guide-dismissed, bh-onboarding-tour-done", "Butwal Hacks", "Remember your progress through dashboard set-up"],
              ["bh-signed-up-<account id>", "Butwal Hacks", "Stops a first sign-in being counted twice in analytics. Only with analytics consent"],
              ["PostHog (as above)", "PostHog", "If you accepted analytics and sign in, your analytics are linked to your account identifier, name and email address"],
              ["Error monitoring", "Sentry", "Error reports and sampled session replays, with all text masked"],
              ["Calendar connection", "Google", "Only if you connect Google Calendar"],
            ]}
          />
          <p>We will update this notice before the app returns if anything here changes.</p>
        </>
      ),
    },
    {
      id: "choices",
      title: "8. Your choices",
      content: (
        <>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <strong>Change your analytics choice</strong> with the button below. It clears your
              choice and PostHog&rsquo;s storage, and the banner asks again.
            </li>
            <li>
              <strong>Block or delete cookies</strong> in your browser settings. The site still
              works; it just forgets your preferences.
            </li>
            <li><strong>Use a content blocker</strong> or tracking protection to stop analytics.</li>
            <li>
              <strong>Do Not Track:</strong> browsers handle it inconsistently, so we do not respond
              to it. We ask for your consent instead.
            </li>
          </ul>
          <CookieChoiceReset />
        </>
      ),
    },
    {
      id: "changes",
      title: "9. Changes",
      content: (
        <p>
          If we add a cookie or change how we use one, we will update this notice and its date
          first. Every version is kept in our public repository history.
        </p>
      ),
    },
    {
      id: "contact",
      title: "10. Questions",
      content: (
        <p>
          Email <a href="mailto:tech@butwalhacks.com" className={linkClass}>tech@butwalhacks.com</a>.
          Our <Link href="/policies/privacy" className={linkClass}>Privacy Policy</Link> explains
          how we handle personal data in general.
        </p>
      ),
    },
  ]

  return (
    <div className="min-h-dvh bg-background">
      <BreadcrumbJsonLd crumbs={[{ name: "Cookie Notice", path: "/cookie-policy" }]} />
      <LegalDocumentLayout
        title="Cookie Notice"
        summary="The cookies and browser storage we use, why, and how to change your choice."
        lastUpdated="December 25, 2026"
        effectiveDate="December 25, 2026"
        activePolicy="cookie"
        sections={sections}
      />
    </div>
  )
}
