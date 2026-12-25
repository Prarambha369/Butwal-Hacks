import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, CalendarDays, Users } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { getMyRegisteredEvents } from "@/lib/actions/my-reads";
import { auth0 } from "@/lib/auth0";
import { hasEnded } from "@/lib/event-status";
import { CreateTeamForm } from "./create-team-form";

// Metadata lives in layout.tsx.

export default async function CreateTeamPage() {
  const session = await auth0.getSession();
  if (!session?.user) redirect("/auth/login?returnTo=/teams/create");

  const events = (await getMyRegisteredEvents()).filter((event) => event.is_published && !hasEnded(event));

  return (
    <main className="min-h-dvh bg-background">
      <div className="mx-auto max-w-2xl px-4 py-14 sm:py-16">
        {/* Back link */}
        <Link
          href="/teams"
          className="inline-flex items-center gap-1.5 text-xs font-mono text-muted-foreground hover:text-primary transition-colors group mb-8"
        >
          <ArrowLeft className="w-3 h-3 transition-transform group-hover:-translate-x-0.5" />
          Back to Teams
        </Link>

        <div className="space-y-6">
          <div>
            <div className="inline-flex p-3 rounded-xl bg-primary-red/10 text-primary-red mb-4">
              <Users className="w-6 h-6" />
            </div>
            <h1 className="text-3xl md:text-4xl font-black tracking-tight text-primary">
              Create a Team
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Teams let you collaborate with fellow hackers on projects and compete in events together.
            </p>
          </div>

          {events.length > 0 ? (
            <CreateTeamForm events={events.map(({ id, title }) => ({ id, title }))} />
          ) : (
            <EmptyState
              icon={<CalendarDays className="w-12 h-12" />}
              title="Register for an event first"
              description="A team belongs to an event. Once you have registered for one, come back here and create your team."
              actions={[{ label: "See events", href: "/events", variant: "primary" }]}
            />
          )}
        </div>
      </div>
    </main>
  );
}
