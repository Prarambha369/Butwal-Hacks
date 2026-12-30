import { redirect } from "next/navigation";
import NextDynamic from "next/dynamic";
import { auth0 } from "@/lib/auth0";
import { createServiceClient } from "@/utils/supabase";
import { organizerNav } from "@/lib/dashboard-nav";
import { getDashboardChoices } from "@/lib/dashboard-choices";

export const dynamic = "force-dynamic";

// ponytail: Command palette uses native dialog with no extra deps (no cmdk/kbar).
const DashboardNavProvider = NextDynamic(() =>
  import("@/components/dashboard-nav-provider").then((m) => m.DashboardNavProvider),
);

const DashboardShell = NextDynamic(() =>
  import("@/components/dashboard/shell/dashboard-shell").then((m) => ({ default: m.DashboardShell })),
);
import { deniedPath, organizerRedirect } from "@/lib/dashboard-access";
import { organizerTimelines } from "@/lib/event-organizers";

export default async function OrganizerDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth0.getSession();
  const userId = session?.user?.sub ?? "none";

  const db = createServiceClient();
  const { data: profile } = await db
    .from("profiles")
    .select("id, role, slug_id")
    .eq("auth0_user_id", userId)
    .single();

  const subject = {
    role: profile?.role,
    email: session?.user?.email,
    emailVerified: session?.user?.email_verified === true,
  };

  // Identity comes from the Auth0 session, not from profiles: we do not store
  // the address or its verification state.
  const timelines = await organizerTimelines(db, profile?.id, profile?.role);
  if (!timelines) redirect("/dashboard/hacker");

  const blocked = organizerRedirect(subject, timelines.own, undefined, timelines.co);
  if (blocked) {
    redirect(deniedPath(blocked, "organizer", subject.role));
  }

  const slugId = profile?.slug_id ?? userId.slice(0, 8).toUpperCase();

  const choices = await getDashboardChoices();

  return (
    <DashboardNavProvider links={organizerNav}>
      <DashboardShell role="organizer" slugId={slugId} links={organizerNav} choices={choices}>
        {children}
      </DashboardShell>
    </DashboardNavProvider>
  );
} // ponytail: Auth0 session drives layout protection (replaced Supabase Auth).