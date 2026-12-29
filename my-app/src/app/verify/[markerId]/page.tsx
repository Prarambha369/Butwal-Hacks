import { cache } from "react";
import { notFound } from "next/navigation";
import { createServiceClient } from "@/utils/supabase";
import { Metadata } from "next";
import { isCertificateActive, isClaimed, resolveVerifiable } from "@/lib/verify/resolve";
import { MarkerView } from "./marker-view";
import { CertificateView } from "./certificate-view";

type Props = {
  params: Promise<{ markerId: string }>;
};

// The page names the person who earned the credential: for whoever holds the
// link, not for search engines.
const robots = { index: false, follow: false };

/** One lookup for the title and the page. */
const findCredential = cache((id: string) => resolveVerifiable(createServiceClient(), id));

/**
 * Public verification for any credential we print an id for.
 *
 * Resolves a `trust_markers` id first, then a `certificates` id. The second
 * branch is what makes the certificate PDF honest: it tells the recipient to
 * visit `/verify` and prints `certificates.id`, which until now had no
 * resolvable page behind it.
 */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { markerId } = await params;
  const found = await findCredential(markerId);

  if (!found) return { title: "Credential Not Found", robots };

  if (found.kind === "marker") {
    const { marker } = found;
    return {
      title: `${marker.title} — Trust Marker${marker.is_revoked ? " (Revoked)" : ""}`,
      description: `Check a Butwal Hacks achievement marker. See who earned it and who signed it.`,
      robots,
    };
  }

  const { certificate } = found;
  const eventTitle = (certificate.events as { title?: string } | null)?.title ?? null;
  // Says nothing about the holder or their prize, in the title or in a link preview.
  if (!isClaimed(certificate.profile)) {
    const title = `${isCertificateActive(certificate.status) ? "Certificate not claimed yet" : "Revoked certificate"}${eventTitle ? ` — ${eventTitle}` : ""}`;
    const description = "A certificate issued by Butwal Hacks.";
    return { title, description, openGraph: { title, description }, twitter: { title, description }, robots };
  }

  const titleLabel = certificate.award?.trim()
    ? "Certificate of Achievement"
    : "Certificate of Participation";
  return {
    title: `${titleLabel}${eventTitle ? ` — ${eventTitle}` : ""}`,
    description:
      `Verify the authenticity of a Butwal Hacks ${titleLabel.toLowerCase()}.`,
    robots,
  };
}

export default async function VerifyCredentialPage({ params }: Props) {
  const { markerId } = await params;
  const found = await findCredential(markerId);

  if (!found) notFound();

  return found.kind === "marker" ? (
    <MarkerView marker={found.marker} />
  ) : (
    <CertificateView certificate={found.certificate} />
  );
}

// Never cached: a certificate revoked in the database would keep showing as
// active to the next person who checks it, however much later that is.
export const dynamic = "force-dynamic";
