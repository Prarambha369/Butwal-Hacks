import type { ReactNode } from "react";
import Link from "next/link";
import LegalSupportLink from "@/components/legal-support-link";

import type { PolicyNavLink } from "@/lib/policy-registry";

export interface LegalSection {
  id: string;
  title: string;
  content: ReactNode;
}

interface LegalDocumentLayoutProps {
  title: string;
  summary: string;
  lastUpdated: string;
  effectiveDate: string;
  activePolicy: string;
  sections: LegalSection[];
  /** Override the pill nav. Defaults to the three application-page policies. */
  policyLinks?: PolicyNavLink[];
}

export default function LegalDocumentLayout({
  title, summary, lastUpdated, effectiveDate, activePolicy, sections, policyLinks,
}: LegalDocumentLayoutProps) {
  const links: PolicyNavLink[] = policyLinks ?? [
    { id: "privacy", label: "Privacy Policy", href: "/policies/privacy" },
    { id: "terms", label: "Terms of Use", href: "/legal/terms" },
    { id: "cookie", label: "Cookie Notice", href: "/cookie-policy" },
    { id: "index", label: "All policies", href: "/policies" },
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <div className="mb-8">
        <h1 className="text-4xl font-bold tracking-tight text-primary">{title}</h1>
        <p className="mt-2 text-secondary">{summary}</p>
        <div className="mt-4 flex flex-wrap gap-4 text-xs text-secondary">
          <span>Last updated: {lastUpdated}</span>
          <span>Effective: {effectiveDate}</span>
        </div>
      </div>

      {/*
        The full policy set lives in `policies/`. The /legal/* and /cookie-policy
        pages are the public-facing summaries. Where the two differ, the
        `policies/` version governs, and it is the fuller document. The
        data-protection controls described there are our own commitments, not
        statutory obligations -- see the compliance gaps for what still has to be
        confirmed by a Nepal-qualified advocate.

        Only the summary pages get this notice: the /policies pages pass their
        own `policyLinks` and render the canonical text, so calling them a
        summary would be wrong.
      */}
      {!policyLinks && (
      <aside
        className="mb-8 rounded-lg border border-primary-red/30 bg-primary-red/5 p-4 text-sm text-secondary"
        aria-label="Policy status"
      >
        <p className="font-semibold text-primary">About this page</p>
        <p className="mt-2">
          A plain-language summary, looked after by the Butwal Hacks legal team with legal support
          from <LegalSupportLink />. The date above shows the current version. See our{" "}
          <Link href="/policies" className="text-primary-red underline hover:no-underline">
            policies
          </Link>{" "}
          for the rules participants agree to.
        </p>
      </aside>
      )}

      <nav aria-label="Policies" className="flex gap-2 mb-8 pb-4 border-b border-border overflow-x-auto">
        {links.map((link) => (
          <Link
            key={link.id}
            href={link.href}
            className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors whitespace-nowrap ${
              activePolicy === link.id
                ? "bg-primary-red/10 text-primary-red border border-primary-red/30"
                : "text-secondary border border-border hover:text-primary"
            }`}
          >
            {link.label}
          </Link>
        ))}
      </nav>

      <div className="space-y-8">
        {sections.map((section) => (
          <section key={section.id} id={section.id} className="scroll-mt-24">
            <h2 className="text-2xl font-bold text-primary mb-4">{section.title}</h2>
            <div className="text-secondary leading-relaxed space-y-4">{section.content}</div>
          </section>
        ))}
      </div>
    </div>
  );
}
