import Link from "next/link";
import { auth0 } from "@/lib/auth0";
import { createServiceClient } from '@/utils/supabase';
import { buildPageMetadata } from "@/lib/seo"
import { CertificateList, type CertificateListItem } from "./certificate-list";

export const metadata = { ...buildPageMetadata({title: "Certificates", description: "Your earned certificates", path: "/dashboard/hacker/certificates", keywords: []}) };

export const dynamic = "force-dynamic";

export default async function CertificatesPage() {
  const session = await auth0.getSession();
  const userId = session?.user?.sub;

  if (!userId) return <div className="p-12 text-center">Please log in to view your certificates.</div>;

  const supabase = createServiceClient();
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, full_name, is_listed')
    .eq('auth0_user_id', userId)
    .maybeSingle();

  let certificates: CertificateListItem[] = [];
  let certificatesUnavailable = Boolean(profileError);

  if (!profileError && profile?.id) {
    const { data: rows, error: certificatesError } = await supabase
      .from('certificates')
      .select('id, certificate_number, award, team_name, design, issue_date, status, events ( title )')
      .eq('profile_id', profile.id)
      .order('issue_date', { ascending: false });

    if (certificatesError) {
      certificatesUnavailable = true;
    } else {
      certificates = ((rows ?? []) as Array<Record<string, unknown>>).flatMap((row) => {
        if (typeof row.id !== 'string') return [];
        const event = Array.isArray(row.events) ? row.events[0] : row.events;
        const title =
          event &&
          typeof event === 'object' &&
          typeof (event as { title?: unknown }).title === 'string'
            ? (event as { title: string }).title
            : '';
        const rawNumber = typeof row.certificate_number === 'string' ? row.certificate_number.trim() : '';
        const rawAward = typeof row.award === 'string' ? row.award.trim() : '';
        return [{
          id: row.id,
          certificateNumber: rawNumber || null,
          award: rawAward || null,
          teamName: typeof row.team_name === 'string' ? row.team_name.trim() || null : null,
          design: row.design === 'hackday-2026' ? row.design : null,
          issueDate: typeof row.issue_date === 'string' ? row.issue_date : '',
          status: typeof row.status === 'string' ? row.status : null,
          eventTitle: title.trim() || 'Butwal Hacks event',
        }];
      });
    }
  }

  const { data: markers } = profile?.id
    ? await supabase.from('trust_markers').select('title').eq('profile_id', profile.id).eq('is_revoked', false)
    : { data: null };
  const earned = new Set(markers?.map((marker) => marker.title));

  const badges = [
    { key: 'First Ship', title: 'First Ship', desc: 'Submitted a first project' },
    { key: 'Squad Leader', title: 'Squad Leader', desc: 'Formed a team of 3 or more' },
    { key: 'Verified Build', title: 'Trust Verified', desc: 'Got GitHub verification' },
    { key: 'Community Pillar', title: 'Community Pillar', desc: 'Recognised for community work' },
  ].filter((badge) => earned.has(badge.key));

  return (
    <>
      {profile?.is_listed === true && (
        <p className="mb-4 text-sm text-text-body">
          Your profile is public.{' '}
          <Link href="/dashboard/hacker/profile#visibility" className="inline-flex min-h-11 items-center font-semibold text-bh-red-text underline">
            Change this
          </Link>
        </p>
      )}
      <CertificateList
        certificates={certificates}
        holderName={profile?.full_name ?? ''}
        badges={badges}
        unavailable={certificatesUnavailable}
      />
    </>
  );
} // ponytail: Uses Auth0 authentication for all user and role data.
