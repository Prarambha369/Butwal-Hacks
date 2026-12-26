import Link from "next/link";
import { redirect } from "next/navigation";
import { auth0 } from "@/lib/auth0";
import { getDashboardChoices } from "@/lib/dashboard-choices";
import { RoleSelector } from "@/components/dashboard/role-selector";

export const metadata = { title: "Request organizer access" };

export default async function OrganizerRequestPage() {
  const session = await auth0.getSession();
  if (!session?.user?.sub) redirect("/auth/login?returnTo=/dashboard/hacker/organizer-request");
  const { organizerRequest } = await getDashboardChoices();
  if (!organizerRequest) redirect("/dashboard/hacker");

  return organizerRequest === "pending" ? (
    <div className="bh-card mx-auto max-w-lg space-y-3 p-6">
      <h1 className="text-xl font-bold text-primary">Your request is waiting</h1>
      <p className="text-sm text-muted-foreground">
        A maintainer will review your request for organizer access. You don&apos;t need to send it again.
      </p>
      <Link href="/dashboard/hacker" className="inline-flex min-h-[44px] items-center text-sm underline underline-offset-4">
        Back to your dashboard
      </Link>
    </div>
  ) : (
    <RoleSelector
      requestOnly="organizer"
      email={session.user.email ?? ""}
      emailVerified={session.user.email_verified === true}
    />
  );
}
