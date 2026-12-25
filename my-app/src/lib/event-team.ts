import type { createServiceClient } from "@/utils/supabase";

/** The hackathon rules allow one team per person, so check before adding someone to another. */
export async function hasTeamForEvent(
  supabase: ReturnType<typeof createServiceClient>,
  eventId: string,
  profileId: string,
): Promise<boolean> {
  const { data, error } = await supabase
    .from("team_members")
    .select("id, teams!inner(event_id)")
    .eq("profile_id", profileId)
    .eq("teams.event_id", eventId)
    .limit(1);
  if (error) throw error;
  return Boolean(data?.length);
}
