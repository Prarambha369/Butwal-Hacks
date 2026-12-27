import Link from "next/link";
import { createServiceClient } from "@/utils/supabase";
import { getUserProjects } from "@/lib/project-reads";
import { auth0 } from "@/lib/auth0";
import { DEV_USER_ID, isDevAuthBypassEnabled } from "@/lib/dev-auth-bypass";
import { formatDualDate } from "@/lib/nepali-date";
import { PageHeader } from "@/components/dashboard/shell/page-header";
import { StatCard, StatGrid } from "@/components/dashboard/shell/stat-card";
import OnboardingTour from "@/components/dashboard/onboarding-tour";
import { Ballu } from "@/components/mascot/ballu";

import { ArrowRight, CalendarDays } from "lucide-react";

import { buildPageMetadata } from "@/lib/seo";

// ─── Main Page ─────────────────────────────────────────────────────

export const metadata = { ...buildPageMetadata({title: "Hacker Dashboard", description: "Your hacker workspace", path: "/dashboard/hacker", keywords: []}) };

export default async function HackerDashboardPage() {
  const session = await auth0.getSession();
  const userId = session?.user?.sub || (isDevAuthBypassEnabled() ? DEV_USER_ID : undefined);

  // No identity means the profile lookup below would run against
  // `auth0_user_id = undefined` and return nothing, rendering an empty
  // dashboard. The proxy already redirects the normal cases to /auth/login;
  // this is the belt-and-braces check for when it does not.
  if (!userId) {
    return (
      <div className="bh-card p-12 text-center">
        <p className="text-lg font-bold text-primary">Sign in to view your dashboard</p>
      </div>
    );
  }

  // Identity check above, service client below: every query these hands
  // touch is scoped to that identity, so the client is never created for an
  // unauthenticated render.
  const supabase = createServiceClient();

  const { data: profile } = await supabase
    .from("profiles")
    .select("*, trust_markers(*)")
    .eq("auth0_user_id", userId)
    .single();

  const profileId = profile?.id;

  // These three only need `profileId`, so they are independent and were three
  // sequential round-trips (two of them bespoke helpers, each their own query)
  // stacked in front of first paint. The profile lookup has to resolve
  // `profileId` first; the rest now cost one round-trip between them.
  const [userProjects, { data: registrations }] = await Promise.all([
    profileId ? getUserProjects(profileId) : [],
    // Get active event registrations
    supabase
      .from("event_registrations")
      .select("events!inner(id, title, start_date, end_date)")
      .eq("profile_id", profileId ?? "none")
      .gte("events.start_date", new Date().toISOString()),
  ]);

  const trustMarkerCount = (profile?.trust_markers as unknown[])?.length ?? 0;
  // "New Hacker" is the placeholder a profile is created with, not a name.
  const name = profile?.full_name?.trim();
  const greeting = name && name !== "New Hacker" ? `Welcome back, ${name}` : "Welcome back";

  const emptyCard = (
    <div className="bh-card p-10 text-center flex flex-col items-center gap-4">
      <Ballu emotion="welcome" size={96} />
      <div>
        <h2 className="text-lg font-bold text-primary">{greeting}</h2>
        <p className="text-sm text-muted-foreground">
          Your hackathon space is ready. Browse events, submit projects, and see
          your progress in one place.
        </p>
      </div>
      <div className="flex flex-wrap gap-2 justify-center mt-2">
        <Link
          href="/events"
          prefetch={false}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-bh-red-action text-white text-sm font-semibold hover:bg-deep-red transition-all shadow-sm hover:shadow-md"
        >
          Browse Events
          <ArrowRight className="w-4 h-4" />
        </Link>
        <Link
          href="/dashboard/hacker/profile"
          prefetch={false}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-border bg-surface text-sm font-medium text-primary hover:bg-surface-hover transition-all"
        >
          Edit Profile
        </Link>
      </div>
    </div>
  );

  return (
    <>
      <OnboardingTour role="hacker" />
      <div className="space-y-8 pb-20">
        <PageHeader
          title={greeting}
          description="Track your hackathon journey, projects, and achievements."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/events"
                prefetch={false}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-bh-red-action text-white text-sm font-semibold hover:bg-deep-red transition-all shadow-sm hover:shadow-md"
              >
                Browse Events
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/dashboard/hacker/profile"
                prefetch={false}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-border bg-surface text-sm font-medium text-primary hover:bg-surface-hover transition-all"
              >
                Edit Profile
              </Link>
            </div>
          }
        />

        <StatGrid cols={3}>
          <StatCard
            label="Trust Markers"
            value={trustMarkerCount}
            hint="Verified achievements"
          />
          <StatCard
            label="Projects Shipped"
            value={userProjects.length}
            hint="Total projects submitted"
          />
          <StatCard
            label="Hackathons"
            value={registrations?.length ?? 0}
            hint="Events registered"
          />
        </StatGrid>

      {/* Two column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Left: Weekly Build Plan */}
        <div className="lg:col-span-3 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-primary">Upcoming Hackathons</h2>
            {registrations && registrations.length > 0 && (
              <Link href="/events" prefetch={false} className="text-sm text-primary-red hover:underline font-medium">
                View all
              </Link>
            )}
          </div>

          {registrations && registrations.length > 0 ? (
            <div className="space-y-3">
              {registrations.slice(0, 3).map((reg) => {
                const ev = Array.isArray(reg.events) ? reg.events[0] : reg.events;
                const startDate = new Date((ev as { start_date: string }).start_date);

                return (
                  <div key={(ev as { id: string }).id} className="bh-card p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 group hover:shadow-md hover:border-primary-red/20 transition-all">
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="min-w-0">
                        <p className="text-base font-bold text-primary truncate">{(ev as { title: string }).title}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <CalendarDays className="w-4 h-4" />
                          <span className="text-sm font-mono text-muted-foreground">
                            {formatDualDate(startDate)}
                          </span>
                        </div>
                      </div>
                    </div>
                    <Link
                      href={`/dashboard/hacker/projects`}
                      prefetch={false}
                      className="shrink-0 inline-flex items-center justify-center px-4 py-2 rounded-lg bg-bh-red-action text-white text-sm font-semibold hover:bg-deep-red transition-all shadow-sm hover:shadow-md"
                    >
                      Submit Project
                      <ArrowRight className="w-4 h-4 ml-1" />
                    </Link>
                  </div>
                );
              })}
            </div>
          ) : emptyCard}
        </div>

        {/* Right Column */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bh-card p-6">
            <h2 className="text-lg font-bold text-primary">Quick Links</h2>
            <div className="mt-4 space-y-2">
              <Link
                href="/dashboard/hacker/projects"
                prefetch={false}
                className="block w-full rounded-lg border border-border bg-surface text-left px-3 py-2 text-sm font-medium text-primary hover:bg-surface-hover transition-all"
              >
                My Projects
              </Link>
            </div>
          </div>

          <div className="bh-card p-6">
            <h2 className="text-lg font-bold text-primary">Upcoming Events</h2>
            <div className="mt-2 text-sm text-muted-foreground">
              <p className="mb-4">
                Attend hackathons, meet other hackers and build something real.
              </p>
              <Link
                href="/events"
                prefetch={false}
                className="inline-flex items-center gap-2 text-sm font-semibold text-primary-red hover:underline"
              >
                Browse all events
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
    </>
  );
}
