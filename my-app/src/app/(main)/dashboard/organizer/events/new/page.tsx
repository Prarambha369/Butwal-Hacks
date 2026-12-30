import EventCreationForm from "@/components/organizer/event-creation-form";
import { buildPageMetadata } from "@/lib/seo"
import { auth0 } from "@/lib/auth0";
import { createServiceClient } from "@/utils/supabase";


export const metadata = { ...buildPageMetadata({title: "New Event", description: "Create a new event", path: "/dashboard/organizer/events/new", keywords: []}) };

export default async function Page() {
  // A co-organizer reaches this dashboard without the role that creates events.
  const session = await auth0.getSession();
  const { data: profile } = await createServiceClient()
    .from("profiles")
    .select("role")
    .eq("auth0_user_id", session?.user?.sub ?? "none")
    .maybeSingle();
  if (profile?.role !== "organizer" && profile?.role !== "maintainer") {
    return <p className="py-8 text-sm text-muted-foreground">Only event organizers can create events.</p>;
  }

  return (
    <div className="py-8">
      <EventCreationForm />
    </div>
  );
}
