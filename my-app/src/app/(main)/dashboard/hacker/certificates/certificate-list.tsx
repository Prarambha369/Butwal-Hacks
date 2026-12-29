import Link from "next/link";
import { CertificatePreview } from "@/app/verify/[markerId]/certificate-preview";
import { buildLinkedInCertUrl } from "@/lib/certificates/linkedin";
import { SITE_URL } from "@/lib/constants";
import { formatDualDate } from "@/lib/nepali-date";
import type { CertificateDesign } from "@/lib/supabase-types";
import { isCertificateActive } from "@/lib/verify/resolve";

export type CertificateListItem = {
  id: string;
  certificateNumber: string | null;
  award: string | null;
  teamName: string | null;
  design: CertificateDesign | null;
  issueDate: string;
  status: string | null;
  eventTitle: string;
};

type Props = {
  certificates: CertificateListItem[];
  holderName: string;
  badges: { title: string; desc: string }[];
  unavailable: boolean;
};

export function CertificateList({ certificates, holderName, badges, unavailable }: Props) {
  return (
    <div className="flex-1 space-y-10">
      <section>
        <h1 className="text-3xl font-bold tracking-tight text-text-primary">Your certificates</h1>
        {unavailable ? (
          <p className="mt-4 text-text-body">We couldn&apos;t load your certificates right now. Please try again later.</p>
        ) : certificates.length === 0 ? (
          badges.length === 0 && (
            <p className="mt-4 max-w-prose text-text-body">
              You have no certificates yet. When you take part in a Butwal Hacks event, yours will appear here.{" "}
              <Link href="/events" className="text-bh-red-text underline underline-offset-4">
                See upcoming events
              </Link>
            </p>
          )
        ) : (
          <ul className="mt-6 divide-y divide-border">
            {certificates.map((certificate) => (
              <CertificateRow key={certificate.id} certificate={certificate} holderName={holderName} />
            ))}
          </ul>
        )}
      </section>

      {badges.length > 0 && (
        <section>
          <h2 className="text-xl font-bold text-text-primary">Badges</h2>
          <ul className="mt-3 space-y-2">
            {badges.map((badge) => (
              <li key={badge.title} className="text-text-body">
                <span className="font-semibold text-text-primary">{badge.title}.</span> {badge.desc}.
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function CertificateRow({ certificate, holderName }: { certificate: CertificateListItem; holderName: string }) {
  const { eventTitle, award, teamName, issueDate } = certificate;
  const active = isCertificateActive(certificate.status);
  const publicId = certificate.certificateNumber ?? certificate.id;
  const verifyUrl = `${SITE_URL}/verify/${publicId}`;
  const date = issueDate ? formatDualDate(new Date(issueDate)) : null;
  const linkedInUrl = active
    ? buildLinkedInCertUrl({ eventTitle, award, issueDate, certId: publicId, verifyUrl })
    : null;

  return (
    <li className="flex flex-col gap-5 py-6 first:pt-0 md:flex-row md:items-start">
      {/* As on the public page, a revoked certificate is not pictured. */}
      {active && certificate.design === "hackday-2026" && (
        <div className="w-full shrink-0 md:w-72">
          <CertificatePreview
            input={{
              fullName: holderName,
              teamName,
              award,
              certificateNumber: certificate.certificateNumber ?? "",
              issueDate,
              verifyUrl,
            }}
            label={`Certificate for ${eventTitle}${award ? `, ${award}` : ""}, ID ${publicId}`}
          />
        </div>
      )}
      <div className="min-w-0">
        <h2 className="text-lg font-bold text-text-primary">{eventTitle}</h2>
        {award && <p className="text-text-body">{award}</p>}
        {date && <p className="mt-1 text-sm text-text-muted">{date}</p>}
        <p className="break-all font-mono text-sm text-text-muted">{publicId}</p>
        {!active && (
          <p className="mt-2 font-semibold text-bh-red-text">Revoked. This certificate is no longer valid.</p>
        )}
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href={`/verify/${publicId}`} className="bh-btn-secondary border border-border">
            View
          </Link>
          {active && (
            <a href={`/api/certificates/${publicId}/pdf`} download className="bh-btn-ink">
              Download PDF
            </a>
          )}
          {linkedInUrl && (
            <a href={linkedInUrl} target="_blank" rel="noopener noreferrer" className="bh-btn-secondary border border-border">
              Add to LinkedIn
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          )}
        </div>
      </div>
    </li>
  );
}
