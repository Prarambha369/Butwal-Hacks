import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeCertificateNumber } from "@/lib/certificates/number";
import type { CertificateDesign } from "@/lib/supabase-types";

/**
 * `/verify/[id]` resolves two different credentials: `trust_markers` (by UUID)
 * and `certificates` (by UUID or human-readable `certificate_number`, any case).
 */

type VerifiedProfile = {
  id: string;
  full_name?: string | null;
  bh_id?: string | null;
  avatar_url?: string | null;
  email?: string | null;
  /** False: show the name a check needs, but no BH-ID and no profile link. */
  is_listed?: boolean | null;
  is_claimed?: boolean | null;
} | null;

type VerifiedEvent = { id: string; title?: string | null } | null;

export type VerifiedMarker = {
  id: string;
  title: string;
  description?: string | null;
  type: string;
  is_revoked: boolean;
  revocation_reason?: string | null;
  crypto_signature?: string | null;
  created_at: string;
  profile: VerifiedProfile;
  issuer: VerifiedProfile;
  events: VerifiedEvent;
};

export type VerifiedCertificate = {
  id: string;
  issue_date: string;
  /** Free-text status; 'issued' is the default set by the table. */
  status?: string | null;
  certificate_number?: string | null;
  award?: string | null;
  team_name?: string | null;
  design?: CertificateDesign | null;
  created_at: string;
  profile: VerifiedProfile;
  events: VerifiedEvent;
};

export type Verifiable = { kind: "marker"; marker: VerifiedMarker } | { kind: "certificate"; certificate: VerifiedCertificate };

/**
 * A certificate is only trustworthy if it has not been revoked. `certificates.status`
 * predates a CHECK constraint, so anything other than an explicit revocation
 * state counts as active -- unknown values must not silently read as revoked.
 */
const REVOKED_STATUSES = new Set(["revoked", "void", "cancelled", "canceled"]);

export function isCertificateActive(status?: string | null): boolean {
  if (!status) return true;
  return !REVOKED_STATUSES.has(status.trim().toLowerCase());
}

/**
 * Claim first: nobody sees or downloads a certificate, or its holder's name,
 * until the holder has claimed their profile. Anything but a clear yes is no.
 */
export function isClaimed(profile: VerifiedProfile): boolean {
  return profile?.is_claimed === true;
}

/**
 * Resolve an id printed on a credential to the row that backs it.
 *
 * Markers are checked first because they are the credential type with the
 * richest public surface (revocation + signature); a certificate and a marker
 * never share a UUID in practice, so ordering only affects which page renders
 * for an id that somehow exists in both.
 *
 * Returns null when neither table has the id, so callers can 404 once.
 */
const CERTIFICATE_SELECT = `
      id, issue_date, status, certificate_number, award, team_name, design, created_at,
      events ( id, title ),
      profile:profiles!certificates_profile_id_fkey ( id, full_name, bh_id, avatar_url, is_listed, is_claimed )
    `;

export async function resolveVerifiable(
  supabase: SupabaseClient,
  id: string,
): Promise<Verifiable | null> {
  if (!id || typeof id !== "string") return null;

  const trimmed = id.trim();
  if (!trimmed) return null;

  const certNumber = normalizeCertificateNumber(trimmed);
  if (certNumber) {
    const { data: certificate } = await supabase
      .from("certificates")
      .select(CERTIFICATE_SELECT)
      .eq("certificate_number", certNumber)
      .maybeSingle();

    if (certificate) {
      return { kind: "certificate", certificate: certificate as unknown as VerifiedCertificate };
    }
    return null;
  }

  const { data: marker } = await supabase
    .from("trust_markers")
    .select(`
      id, title, description, type, is_revoked, revocation_reason, crypto_signature, created_at,
      events ( id, title ),
      profile:profiles!trust_markers_profile_id_fkey ( id, full_name, bh_id, avatar_url, is_listed ),
      issuer:profiles!trust_markers_issuer_id_fkey ( id, full_name, bh_id, avatar_url, is_listed )
    `)
    .eq("id", trimmed)
    .maybeSingle();

  // PostgREST types nested embeds as arrays; the single-row embeds used here
  // are objects at runtime.
  if (marker) return { kind: "marker", marker: marker as unknown as VerifiedMarker };

  const { data: certificate } = await supabase
    .from("certificates")
    .select(CERTIFICATE_SELECT)
    .eq("id", trimmed)
    .maybeSingle();

  if (certificate) {
    return { kind: "certificate", certificate: certificate as unknown as VerifiedCertificate };
  }

  return null;
}
