import { createServiceClient } from "@/utils/supabase";
import { requireMaintainer } from "@/lib/actions/admin";

import TrustOverridePanel from "@/components/dashboard/maintainer/trust-override-panel";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Trust Override — Maintainer",
  description: "Manually revoke or reinstate trust markers and certificates.",
};

export default async function TrustOverridePage() {
  // Authorization before the service-role client: the maintainer layout gates
  // this segment too, but a page must not rely on another file's guard.
  await requireMaintainer();

  const supabase = createServiceClient();

  // Fetch all trust markers with holder and issuer profile data
  const { data: markers } = await supabase
    .from("trust_markers")
    .select(`
      id, title, description, type, is_revoked, revocation_reason, crypto_signature, created_at,
      event_id,
      profile_id,
      issuer_id,
      profile:profiles!trust_markers_profile_id_fkey ( id, full_name, bh_id ),
      issuer:profiles!trust_markers_issuer_id_fkey ( id, full_name, bh_id )
    `)
    .order("created_at", { ascending: false });

  // Flatten profile data into marker rows
  const flattened = (markers || []).map((m) => {
    const profile = Array.isArray(m.profile) ? m.profile[0] : m.profile;
    const issuer = Array.isArray(m.issuer) ? m.issuer[0] : m.issuer;
    return {
      id: m.id,
      profile_id: m.profile_id,
      issuer_id: m.issuer_id,
      event_id: m.event_id,
      title: m.title,
      description: m.description,
      type: m.type,
      is_revoked: m.is_revoked,
      revocation_reason: m.revocation_reason,
      crypto_signature: m.crypto_signature,
      created_at: m.created_at,
      holder_name: (profile as { full_name?: string } | null)?.full_name ?? null,
      holder_bh_id: (profile as { bh_id?: string } | null)?.bh_id ?? null,
      issuer_name: (issuer as { full_name?: string } | null)?.full_name ?? null,
    };
  });

  // Certificates are the only place revocation_reason is read. It is
  // maintained here and never selected on a public or holder-facing surface.
  const { data: certificates } = await supabase
    .from("certificates")
    .select(`
      id, certificate_number, award, team_name, issue_date, status, revocation_reason, created_at,
      profile:profiles ( full_name, bh_id ),
      events ( title )
    `)
    .order("issue_date", { ascending: false });

  const flattenedCertificates = (certificates || []).map((c) => {
    const profile = Array.isArray(c.profile) ? c.profile[0] : c.profile;
    const event = Array.isArray(c.events) ? c.events[0] : c.events;
    return {
      id: c.id,
      certificate_number: c.certificate_number,
      award: c.award,
      team_name: c.team_name,
      issue_date: c.issue_date,
      status: c.status,
      revocation_reason: c.revocation_reason,
      created_at: c.created_at,
      holder_name: (profile as { full_name?: string } | null)?.full_name ?? null,
      holder_bh_id: (profile as { bh_id?: string } | null)?.bh_id ?? null,
      event_title: (event as { title?: string } | null)?.title ?? null,
    };
  });

  return (
    <div className="flex-1 space-y-8">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight text-primary">Trust Override</h1>
        <p className="text-sm text-muted-foreground">
          Browse, revoke, and reinstate trust markers and certificates across all users.
        </p>
      </div>

      <TrustOverridePanel markers={flattened} certificates={flattenedCertificates} />
    </div>
  );
}
