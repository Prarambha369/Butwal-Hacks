import Link from "next/link";
import { auth0 } from "@/lib/auth0";
import { createServiceClient } from '@/utils/supabase';
import { isCertificateActive } from "@/lib/verify/resolve";
import { buildLinkedInCertUrl } from "@/lib/certificates/linkedin";
import { SITE_URL } from "@/lib/constants";
import { EmptyState } from '@/components/ui/empty-state';
import { buildPageMetadata } from "@/lib/seo"


export const metadata = { ...buildPageMetadata({title: "Certificates", description: "Your earned certificates", path: "/dashboard/hacker/certificates", keywords: []}) };

export const dynamic = "force-dynamic";

export default async function AchievementsPage() {
  const session = await auth0.getSession();
  const userId = session?.user?.sub;

  if (!userId) return <div className="p-12 text-center">Please log in to view achievements.</div>;

  const supabase = createServiceClient();
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id')
    .eq('auth0_user_id', userId)
    .maybeSingle();

  type CertificateListItem = {
    id: string;
    certificateNumber: string | null;
    award: string | null;
    issueDate: string;
    status: string | null;
    eventTitle: string;
  };
  let certificates: CertificateListItem[] = [];
  let certificatesUnavailable = Boolean(profileError);

  if (!profileError && profile?.id) {
    const { data: rows, error: certificatesError } = await supabase
      .from('certificates')
      .select('id, certificate_number, award, issue_date, status, events ( title )')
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
          issueDate: typeof row.issue_date === 'string' ? row.issue_date : '',
          status: typeof row.status === 'string' ? row.status : null,
          eventTitle: title.trim() || 'Butwal Hacks event',
        }];
      });
    }
  }

  const { data: userBadges } = await supabase
    .from('trust_markers')
    .select('title')
    .eq('auth0_user_id', userId);

  const unlockedBadgeIds = new Set(userBadges?.map(b => b.title) || []);
  const anyUnlocked = unlockedBadgeIds.size > 0;

  const achievementList = [
    { id: 'first-project', title: 'First Ship', desc: 'Submit your first project', unlocked: unlockedBadgeIds.has('First Ship') },
    { id: 'team-lead', title: 'Squad Leader', desc: 'Form a team of 3+ members', unlocked: unlockedBadgeIds.has('Squad Leader') },
    { id: 'verified', title: 'Trust Verified', desc: 'Get GitHub verification', unlocked: unlockedBadgeIds.has('Verified Build') },
    { id: 'impact', title: 'Community Pillar', desc: 'Reach 100 project likes', unlocked: unlockedBadgeIds.has('Community Pillar') },
  ];

  return (
    <div className="flex-1 space-y-8">
      {certificatesUnavailable ? (
        <p className="text-sm text-muted-foreground">
          We couldn&apos;t load your certificates right now. Please try again later.
        </p>
      ) : certificates.length > 0 ? (
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-primary">Your Certificates</h2>
          <ul className="space-y-3">
            {certificates.map((certificate) => {
              const active = isCertificateActive(certificate.status);
              const linkKey = certificate.certificateNumber ?? certificate.id;
              const linkedInUrl = active
                ? buildLinkedInCertUrl({
                    eventTitle: certificate.eventTitle,
                    award: certificate.award,
                    issueDate: certificate.issueDate,
                    certId: linkKey,
                    verifyUrl: `${SITE_URL}/verify/${linkKey}`,
                  })
                : null;
              return (
                <li
                  key={certificate.id}
                  className="bh-card p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                >
                  <div className="space-y-1">
                    <p className="text-base font-bold text-primary">{certificate.eventTitle}</p>
                    {certificate.certificateNumber && (
                      <p className="text-xs font-mono text-muted-foreground">
                        {certificate.certificateNumber}
                      </p>
                    )}
                    <p className={`text-sm ${active ? "text-status-green" : "text-primary-red"}`}>
                      {active ? "Issued" : "Revoked"}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-4">
                    <Link
                      href={`/verify/${linkKey}`}
                      className="text-sm font-semibold text-primary-red hover:underline"
                    >
                      View certificate
                    </Link>
                    {active && (
                      <a
                        href={`/api/certificates/${linkKey}/pdf`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm font-semibold text-primary hover:underline"
                      >
                        Download PDF
                      </a>
                    )}
                    {linkedInUrl && (
                      <a
                        href={linkedInUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm font-semibold text-primary hover:underline"
                      >
                        Add to LinkedIn
                        <span className="sr-only"> (opens in a new tab)</span>
                      </a>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">

          <h1 className="text-3xl font-bold tracking-tight text-primary">Your Achievements</h1>
          <p className="text-sm text-muted-foreground">Track your progress and unlock new trust markers.</p>
        </div>
        <div className="bh-card px-6 py-3 flex items-center gap-4">
          <div className="text-right">
            <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">Credentials</p>
            <p className="text-lg font-bold font-mono text-primary">{unlockedBadgeIds.size}</p>
          </div>
        </div>
      </div>

      {anyUnlocked ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {achievementList.map((ach) => (
            <div 
              key={ach.id} 
              className={`bh-card p-6 transition-all duration-500 ${
                ach.unlocked ? 'border-bh-red-500/30 bg-primary-red/5' : 'grayscale text-muted-foreground'
              }`}
            >
              <h3 className="text-xl font-bold mb-2">{ach.title}</h3>
              <p className="text-sm text-muted-foreground mb-6">{ach.desc}</p>
              <div className="flex items-center justify-between pt-4 border-t border-border">
                <span className="text-[10px] font-mono text-muted-foreground">{ach.unlocked ? "✓ Earned" : "Locked"}</span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          mascot="calm-neutral"
          title="No achievements yet"
          description="Start building to unlock achievements. Submit your first project, join a team, and earn trust markers."
          actions={[
            { label: "Explore events", href: "/events", variant: "primary" },
            { label: "Submit a project", href: "/dashboard/hacker/projects", variant: "secondary" },
          ]}
          hint="Start building to unlock achievements and trust markers"
        />
      )}
    </div>
  );
} // ponytail: Uses Auth0 authentication for all user and role data.
