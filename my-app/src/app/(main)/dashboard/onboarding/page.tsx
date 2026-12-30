import { redirect } from "next/navigation";
import { auth0 } from "@/lib/auth0";
import { roleHome } from "@/lib/role-gate";
import { createServiceClient } from "@/utils/supabase";
import { RoleSelector } from "@/components/dashboard/role-selector";
import AssistantPanel from "@/components/assistant-panel";
;
import { Ballu } from "@/components/mascot/ballu";
import { buildPageMetadata } from "@/lib/seo"
import { PublicProfileToggle } from "@/components/dashboard/hacker/public-profile-toggle";
import { ProfileBannerField } from "@/components/dashboard/hacker/profile-banner-field";
import { SITE_URL } from "@/lib/constants";

export const metadata = { ...buildPageMetadata({title: "Onboarding", description: "Complete your onboarding", path: "/dashboard/onboarding", keywords: []}) };

export const dynamic = "force-dynamic";

/**
 * /dashboard/onboarding — post-login role selection gate.
 *
 * One flow, three destinations:
 *  - Hacker     → /dashboard/hacker   (BH-ID already issued; build profile, find teammates)
 *  - Organizer  → /dashboard/organizer (force first event creation)
 *  - Maintainer → /dashboard/maintainer (already has access)
 *
 * Returning users (ROLE_SELECTED_KEY set, or non-hacker role) skip straight
 * to their dashboard. New sessions see only the role picker — no hub noise.
 *
 * NOTE: Auth0 post-login redirect should point here (not /dashboard).
 * That redirect URL is set in Auth0 Application config → Application URIs,
 * not in this codebase. Update it to /dashboard/onboarding to make this
 * gate the true first experience after login.
 */
export default async function OnboardingPage() {
  const session = await auth0.getSession();
  if (!session?.user?.sub) {
    redirect("/auth/login");
  }

  const email = session.user.email ?? "";
  const emailVerified = session.user.email_verified === true;
  const userId = session.user.sub;

  const db = createServiceClient();
  const { data: profile } = await db
    .from("profiles")
    .select("*")
    .eq("auth0_user_id", userId)
    .single();

  const currentRole = profile?.role ?? "hacker";

  // Non-hacker roles already have a destination — skip the picker
  if (currentRole !== "hacker") {
    redirect(roleHome(currentRole));
  }

  // When the user already picked a role in a previous session, the client
  // RoleSelector reads ROLE_SELECTED_KEY from localStorage and instead of
  // showing the picker again it renders a "proceed as Hacker" fallback.
  // We still render RoleSelector here so that client logic can run.

  return (
    <div className="min-h-dvh bg-bg-base flex flex-col">
      {/* Navbar-style top bar */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-border bg-surface">
        <div className="flex items-center gap-2">
                    <span className="text-sm font-bold uppercase tracking-widest text-primary-red">
            Butwal Hacks
          </span>
        </div>
        <div className="text-[11px] font-mono text-muted-foreground">
          {email}
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-start p-4 pb-20">
        <div className="w-full max-w-2xl">
          {/* Welcome + track cards */}
          <WelcomeSection />

          {profile && (
            <section aria-labelledby="visibility-heading" className="bh-card mb-6 p-5">
              <h2 id="visibility-heading" className="mb-3 font-bold text-primary">
                Who can see your profile
              </h2>
              <PublicProfileToggle
                initialListed={profile.is_listed === true}
                profileUrl={profile.bh_id ? `${SITE_URL}/p/${profile.bh_id}` : undefined}
              />
            </section>
          )}

          {profile && (
            <section className="bh-card mb-6 p-5">
              <ProfileBannerField initialUrl={profile.banner_url ?? null} />
              <p className="mt-2 text-xs text-muted-foreground">Optional. You can skip this and add it later.</p>
            </section>
          )}

          <RoleSelector email={email} emailVerified={emailVerified} hideWelcome />

          {/* Persistent BH Bot helper — flow-aware suggestions for this path */}
          <AssistantPanel context="hacker" />
        </div>
      </main>
    </div>
  );
}

function WelcomeSection() {
  return (
    <div className="text-center space-y-6 mb-10">
      <div className="inline-flex">
        <Ballu emotion="waving" size={64} />
      </div>

      <h1 className="text-3xl md:text-4xl font-black tracking-tight text-primary">
        Welcome to Butwal Hacks
      </h1>

      <p className="text-sm text-muted-foreground max-w-lg mx-auto leading-relaxed">
        Pick the role that fits what you want to do next. Your BH-ID travels with
        you either way, and you can change your role later or request an upgrade.
      </p>
      <p className="text-xs text-muted-foreground max-w-lg mx-auto leading-relaxed">
        New here? Everything is free, beginners are welcome, and our community is moderated.
        You are safe to ask basic questions.
      </p>

      {/* Two destination cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg mx-auto text-left">
        <TrackCard
          title="Hacker"
          color="text-status-green"
          bg="bg-status-green/10"
          border="border-status-green/20"
          description="Get your BH-ID (your Hacker ID), finish your profile, find teammates, and ship your first project."
        />
        <TrackCard
          title="Organizer"
          color="text-status-yellow"
          bg="bg-status-yellow/10"
          border="border-status-yellow/20"
          description="Run hackathons. Create your first event, issue trust markers, and manage participants."
        />
      </div>

      <p className="text-[11px] text-muted-foreground">
        Already have a role? Choose it below and the system sends you there.
      </p>
    </div>
  );
}

function TrackCard({
  title,
  color,
  bg,
  border,
  description,
}: {
  title: string;
  color: string;
  bg: string;
  border: string;
  description: string;
}) {
  return (
    <div
      className={`bh-card p-4 border ${border} ${bg} rounded-xl`}
    >
      <h3 className={`text-sm font-bold ${color} mb-1`}>{title}</h3>
      <p className="text-[11px] text-muted-foreground leading-relaxed">
        {description}
      </p>
    </div>
  );
}
