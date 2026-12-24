import type { createServiceClient } from "@/utils/supabase";

/** Is this profile on this team? Check before writing anything against a team id a caller sent. */
export async function isTeamMember(
  supabase: ReturnType<typeof createServiceClient>,
  teamId: string,
  profileId: string,
): Promise<boolean> {
  const { data } = await supabase
    .from("team_members")
    .select("id")
    .eq("team_id", teamId)
    .eq("profile_id", profileId)
    .maybeSingle();
  return !!data;
}

/** Did this profile register for the event? A project may only be entered into one they did. */
export async function isRegistered(
  supabase: ReturnType<typeof createServiceClient>,
  eventId: string,
  profileId: string,
): Promise<boolean> {
  const { data } = await supabase
    .from("event_registrations")
    .select("id")
    .eq("event_id", eventId)
    .eq("profile_id", profileId)
    .maybeSingle();
  return !!data;
}
