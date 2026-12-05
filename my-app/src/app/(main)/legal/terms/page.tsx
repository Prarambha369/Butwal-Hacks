import type { Metadata } from "next"
import Link from "next/link"
import { buildPageMetadata } from "@/lib/seo"

import LegalDocumentLayout from "@/components/legal-document-layout"
import BreadcrumbJsonLd from "@/components/seo/breadcrumb-json-ld";

export const dynamic = "force-static";

export const metadata: Metadata = buildPageMetadata({
  title: "Terms of Use: Plain-Language Summary",
  description:
    "The rules for using the Butwal Hacks website and services: age and guardian consent, acceptable use, your content, liability, and how to contact us.",
  path: "/legal/terms",
})

const linkClass = "text-primary-red underline hover:no-underline"

/**
 * Public summary of `policies/TERMS_OF_SERVICE.md` (the Terms of Use). The
 * markdown governs; when one changes, change the other in the same PR.
 */
export default function TermsOfUsePage() {
  const sections = [
    {
      id: "about",
      title: "1. About these Terms",
      content: (
        <>
          <p>
            These Terms apply when you use www.butwalhacks.com, app.butwalhacks.com and the other
            services Butwal Hacks provides. By using them you accept these Terms, our{" "}
            <Link href="/policies/privacy" className={linkClass}>Privacy Policy</Link> and our{" "}
            <Link href="/policies/code-of-conduct" className={linkClass}>Code of Conduct</Link>.
            Event-specific rules, such as the{" "}
            <Link href="/policies/hackathon-rules" className={linkClass}>Hackathon Rules</Link>,
            also apply when you take part in that event.
          </p>
          <p>
            Butwal Hacks is a student-run, non-profit youth technology community based in Butwal,
            Nepal. We are not yet a registered legal entity. Our office is at Shankarnagar-2,
            Tilottama, Rupandehi, Lumbini Province, Nepal, and events take place at partner venues
            announced on each event&rsquo;s page.
          </p>
        </>
      ),
    },
    {
      id: "age",
      title: "2. Age and young people",
      content: (
        <ul className="list-disc space-y-1 pl-5">
          <li>Anyone can browse the public website.</li>
          <li>To create an account or take part in an event you must be 13 or older.</li>
          <li>Ages 13 to 15 need a signed parent or guardian consent form.</li>
          <li>Ages 16 and 17 need approval from a parent or guardian by phone call or message; no form is needed.</li>
          <li>18 and over need no guardian consent.</li>
          <li>
            You, and if you are under 18 your parent or guardian, are responsible for confirming
            that you meet each event&rsquo;s eligibility rules. We rely on the information you give us.
          </li>
        </ul>
      ),
    },
    {
      id: "available-today",
      title: "3. What is available today",
      content: (
        <p>
          The public website is open to everyone. Accounts, sign-in, event registration and the
          dashboard are paused while app.butwalhacks.com is under maintenance until 26 December
          2026. The parts of these Terms about accounts apply once those features return. When
          they do, give accurate information, keep your login secure, and tell us at{" "}
          <a href="mailto:tech@butwalhacks.com" className={linkClass}>tech@butwalhacks.com</a> if
          you think someone else has used your account.
        </p>
      ),
    },
    {
      id: "use",
      title: "4. Using our services",
      content: (
        <>
          <p>You may use our services for learning, community and other non-commercial purposes. You must not:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>break the law or the Code of Conduct, or harass, threaten or discriminate against anyone</li>
            <li>post illegal, hateful or sexually explicit content, or anything that puts a young person at risk</li>
            <li>impersonate anyone, or claim work or credentials that are not yours</li>
            <li>access accounts, data or areas you are not allowed into, upload malware, or disrupt the services</li>
            <li>scrape or overload the services, or get around rate limits</li>
            <li>collect other people&rsquo;s personal data without their consent</li>
            <li>commercially exploit the services, or use our name or logo to suggest we endorse you</li>
          </ul>
          <p>
            We are a volunteer community. We may change or pause any part of our services, and we
            cannot promise support or that they will always be available.
          </p>
        </>
      ),
    },
    {
      id: "content",
      title: "5. Content and intellectual property",
      content: (
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>Your content stays yours.</strong> You give us a non-exclusive, royalty-free
            licence to host and share it to run our programmes and promote Butwal Hacks. You can
            withdraw promotional use by emailing{" "}
            <a href="mailto:contact@butwalhacks.com" className={linkClass}>contact@butwalhacks.com</a>.
          </li>
          <li>Only submit content you have the right to share. We may remove content that breaks these Terms.</li>
          <li>
            Our source code is open source under the licence in our{" "}
            <a href="https://github.com/Prarambha369/Butwal-Hacks" className={linkClass}>repository</a>.
            The Butwal Hacks name, logo and mascot are not covered by that licence.
          </li>
          <li>If you send us feedback, we may use it freely.</li>
          <li>To report content that infringes your rights, email contact@butwalhacks.com.</li>
        </ul>
      ),
    },
    {
      id: "privacy",
      title: "6. Privacy and cookies",
      content: (
        <p>
          Our <Link href="/policies/privacy" className={linkClass}>Privacy Policy</Link> explains
          how we handle personal data, and our{" "}
          <Link href="/cookie-policy" className={linkClass}>Cookie Notice</Link> lists the cookies
          and browser storage we use. If these Terms and the Privacy Policy disagree about personal
          data, the Privacy Policy applies.
        </p>
      ),
    },
    {
      id: "third-parties",
      title: "7. Third parties and sponsors",
      content: (
        <p>
          We link to sites we do not run, such as partner event registration pages, GitHub and
          social media. Their own terms apply. Sponsors help fund our events, but they do not
          control our services and never receive your personal data from us.
        </p>
      ),
    },
    {
      id: "credentials",
      title: "8. Credentials and certificates",
      content: (
        <p>
          Certificates and trust markers are records issued by Butwal Hacks. They are not
          professional, academic or government qualifications.
        </p>
      ),
    },
    {
      id: "liability",
      title: "9. Disclaimers and liability",
      content: (
        <>
          <p>
            As far as the law allows, our services are provided &ldquo;as is&rdquo;. We are not
            liable for indirect loss, and our total liability is limited to NPR 20,000. If you break these Terms and that
            causes a claim against us, you agree to cover our reasonable costs.
          </p>
          <p>
            Nothing here limits liability for fraud, or for death or injury caused by our
            negligence, or removes rights you have under Nepal&rsquo;s Consumer Protection Act,
            2075 (2018).
          </p>
        </>
      ),
    },
    {
      id: "termination",
      title: "10. Suspension and termination",
      content: (
        <p>
          You can stop using our services at any time. We may suspend or end your access if you
          break these Terms or the Code of Conduct, usually after telling you why and letting you
          respond, unless we need to act at once to prevent harm. Organisers and volunteers who
          break a signed non-disclosure agreement may face the penalty set out in that agreement.
        </p>
      ),
    },
    {
      id: "changes",
      title: "11. Changes to these Terms",
      content: (
        <p>
          We will change the date at the top when we update these Terms, and keep every version in
          our public repository. For a material change, we will post a notice and, where we have
          your email address, email you at least 14 days before it takes effect.
        </p>
      ),
    },
    {
      id: "law",
      title: "12. Governing law and disputes",
      content: (
        <p>
          These Terms are governed by the laws of Nepal. Please raise any complaint with us
          first at contact@butwalhacks.com; we will acknowledge it within five working days. If we
          cannot resolve it, the courts of Rupandehi district, Nepal, decide.
        </p>
      ),
    },
    {
      id: "general",
      title: "13. General",
      content: (
        <p>
          We may send notices by email or on the website. We aim to meet WCAG 2.1 AA; tell us if
          something is hard to use. If part of these Terms is unenforceable, the rest still applies.
          We may transfer these Terms to a registered Butwal Hacks legal entity.
        </p>
      ),
    },
    {
      id: "contact",
      title: "14. Contact",
      content: (
        <ul className="list-disc space-y-1 pl-5">
          <li>General questions, legal notices and complaints: <a href="mailto:contact@butwalhacks.com" className={linkClass}>contact@butwalhacks.com</a></li>
          <li>Privacy, data requests and security: <a href="mailto:tech@butwalhacks.com" className={linkClass}>tech@butwalhacks.com</a></li>
          <li>Phone: <a href="tel:+9779768841245" className={linkClass}>+977 976-8841245</a></li>
          <li>Office: Shankarnagar-2, Tilottama, Rupandehi, Lumbini Province, Nepal</li>
        </ul>
      ),
    },
  ]

  return (
    <div className="min-h-dvh bg-background">
      {/* There is no /legal index page, so the trail is Home > Terms of Use. */}
      <BreadcrumbJsonLd crumbs={[{ name: "Terms of Use", path: "/legal/terms" }]} />

      <LegalDocumentLayout
        title="Terms of Use"
        summary="The rules for using the Butwal Hacks website and services, in plain language."
        lastUpdated="December 1, 2026"
        effectiveDate="December 1, 2026"
        activePolicy="terms"
        sections={sections}
      />
    </div>
  )
}
