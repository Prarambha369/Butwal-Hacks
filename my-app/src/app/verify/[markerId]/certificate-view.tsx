import type { VerifiedCertificate } from "@/lib/verify/resolve";
import { isCertificateActive, isClaimed } from "@/lib/verify/resolve";
import Link from "next/link";
import { formatDualDate } from "@/lib/nepali-date";
import { buildLinkedInCertUrl } from "@/lib/certificates/linkedin";
import { APP_URL, SITE_URL } from "@/lib/constants";
import { CertificatePreview } from "./certificate-preview";
import { CopyLinkButton } from "./copy-link-button";

const CLAIM_URL = `${APP_URL}/auth/login?screen_hint=signup&returnTo=/dashboard/hacker/certificates`;

/** Nothing about the holder: no name, team, award or picture until they claim it. */
function UnclaimedCertificate({ publicId, eventTitle, active }: { publicId: string; eventTitle: string | null; active: boolean }) {
  return (
    <main className="min-h-dvh bg-background px-4 pt-10 pb-36 sm:px-6 sm:pt-20">
      <div className="mx-auto max-w-xl">
        <h1 className="text-2xl font-extrabold text-text-primary sm:text-3xl">
          {active ? "This certificate has not been claimed yet" : "This certificate has been revoked"}
        </h1>
        <p className="mt-4 text-text-body">
          Butwal Hacks issued it for {eventTitle ?? "one of its events"}.{" "}
          {active
            ? "Its owner has not claimed it yet, so the details are not shown."
            : "It has since been withdrawn. It is not valid, so please do not accept it as proof of anything."}
        </p>
        <p className="mt-4 text-sm text-text-muted">
          Certificate ID <span className="break-all font-mono text-text-primary">{publicId}</span>
        </p>
        {active && (
          <a href={CLAIM_URL} className="bh-btn-primary mt-8">
            Claim my certificate
          </a>
        )}
      </div>
    </main>
  );
}

/**
 * Public view of a certificate -- the page a participant lands on from their
 * email, or a third party from the code printed on the PDF.
 */
export function CertificateView({ certificate }: { certificate: VerifiedCertificate }) {
  const active = isCertificateActive(certificate.status);
  const profile = certificate.profile;
  const holderName = profile?.full_name ?? null;
  const holderBhId = profile?.is_listed ? profile.bh_id : null;
  const eventTitle = (certificate.events as { title?: string })?.title ?? null;
  const certNumber = certificate.certificate_number?.trim() || null;
  const award = certificate.award?.trim() || null;
  const teamName = certificate.team_name?.trim() || null;
  const kind = award ? "Certificate of Achievement" : "Certificate of Participation";
  const publicId = certNumber ?? certificate.id;
  const verifyUrl = `${SITE_URL}/verify/${publicId}`;
  const date = formatDualDate(new Date(certificate.issue_date));
  const linkedInUrl = buildLinkedInCertUrl({
    eventTitle: eventTitle ?? "",
    award,
    issueDate: certificate.issue_date,
    certId: publicId,
    verifyUrl,
  });

  if (!isClaimed(profile)) {
    return <UnclaimedCertificate publicId={publicId} eventTitle={eventTitle} active={active} />;
  }

  const where = eventTitle ?? "a Butwal Hacks event";
  const reason = award ? `Awarded ${award} at ${where}.` : `For taking part in ${where}.`;

  const details: [string, React.ReactNode][] = [
    ["Team", teamName],
    ["Date", date],
    ["Certificate ID", <span key="id" className="break-all font-mono">{publicId}</span>],
    [
      "Profile",
      holderBhId && (
        <Link key="profile" href={`/p/${holderBhId}`} className="font-mono text-bh-red-text underline underline-offset-4">
          {holderBhId}
        </Link>
      ),
    ],
  ];

  return (
    <main className="min-h-dvh bg-background px-4 pt-6 pb-36 sm:px-6 sm:pt-10 sm:pb-16">
      <div className="mx-auto max-w-4xl">
        {/* A revoked certificate is not shown: a picture of it would pass for a valid one. */}
        {active && certificate.design === "hackday-2026" && (
          <div className="mb-8">
            <CertificatePreview
              input={{
                fullName: holderName ?? "",
                teamName,
                award,
                certificateNumber: certNumber ?? "",
                issueDate: certificate.issue_date,
                verifyUrl,
              }}
              label={`${kind}${holderName ? ` for ${holderName}` : ""}${teamName ? `, team ${teamName}` : ""}. ${reason} Issued by Butwal Hacks on ${date}. Certificate ID ${publicId}.`}
            />
          </div>
        )}

        {!active && (
          <div className="mb-8 border-l-4 border-bh-red-500 pl-4">
            <h1 className="text-2xl font-extrabold text-bh-red-text sm:text-3xl">This certificate has been revoked</h1>
            <p className="mt-2 text-text-body">
              Butwal Hacks has withdrawn it. It is not valid, so please do not accept it as proof of anything.
            </p>
          </div>
        )}

        <p className="text-sm text-text-muted">{active ? `${kind}, issued to` : `${kind}, formerly issued to`}</p>
        {active ? (
          <h1 className="mt-1 text-2xl font-extrabold break-words text-text-primary sm:text-3xl">
            {holderName ?? "Recipient no longer on record"}
          </h1>
        ) : (
          <p className="mt-1 text-xl font-bold break-words text-text-primary">
            {holderName ?? "Recipient no longer on record"}
          </p>
        )}
        <p className="mt-2 text-lg text-text-body">{reason}</p>

        <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
          {details.map(
            ([term, value]) =>
              value && (
                <div key={term} className="contents">
                  <dt className="text-text-muted">{term}</dt>
                  <dd className="min-w-0 text-text-primary">{value}</dd>
                </div>
              ),
          )}
        </dl>

        {active && (
          <>
            <p className="mt-6 text-text-body">Butwal Hacks issued this certificate, and it is valid.</p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a href={`/api/certificates/${publicId}/pdf`} download className="bh-btn-primary">
                Download PDF
              </a>
              {linkedInUrl && (
                <a href={linkedInUrl} target="_blank" rel="noopener noreferrer" className="bh-btn-secondary border border-border">
                  Add to LinkedIn
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              )}
              <CopyLinkButton url={verifyUrl} />
            </div>
          </>
        )}
      </div>
    </main>
  );
}
