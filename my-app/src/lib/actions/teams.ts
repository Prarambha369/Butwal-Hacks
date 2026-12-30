"use server";

import { createServiceClient } from "@/utils/supabase";
import { revalidatePath } from "next/cache";
import { resolveProfileId } from "@/lib/profile-resolver";
import { hasTeamForEvent } from "@/lib/event-team";
import { runsEvent } from "@/lib/event-organizers";

/** The public team pages are cached, so show a change to a team straight away. */
function refreshTeamPages(teamId: string) {
  revalidatePath("/teams");
  revalidatePath(`/teams/${teamId}`);
}

export async function sendTeamInvite(teamId: string, profileId: string) {
  const supabase = createServiceClient();
  const senderId = await resolveProfileId();

  const { data: membership } = await supabase
    .from("team_members").select("id").eq("team_id", teamId).eq("profile_id", senderId).single();
  if (!membership) throw new Error("You must be a team member to send invites");

  const [{ data: member }, { data: invite }] = await Promise.all([
    supabase.from("team_members").select("id").eq("team_id", teamId).eq("profile_id", profileId).limit(1),
    supabase.from("team_invites").select("id").eq("team_id", teamId).eq("profile_id", profileId).eq("status", "pending").limit(1),
  ]);
  if (member?.length) return { success: false, error: "They are already on your team." };
  if (invite?.length) return { success: false, error: "They already have an invite from your team." };

  const { error } = await supabase
    .from("team_invites")
    .insert({ team_id: teamId, profile_id: profileId, status: "pending" });
  if (error) throw error;

  revalidatePath("/teams");
  return { success: true };
}

export async function acceptTeamInvite(inviteId: string) {
  const supabase = createServiceClient();
  const profileId = await resolveProfileId();

  const { data: invite } = await supabase
    .from("team_invites").select("*").eq("id", inviteId).single();
  if (!invite) throw new Error("Invite not found");

  // Only the intended recipient can accept
  if (invite.profile_id !== profileId) throw new Error("This invite is not for you");
  if (invite.status !== "pending") throw new Error("This invite is no longer open");

  const { data: team } = await supabase.from("teams").select("event_id").eq("id", invite.team_id).maybeSingle();
  if (team?.event_id && (await hasTeamForEvent(supabase, team.event_id, profileId))) {
    return { success: false as const, error: "You are already on a team for this event. Leave that team first." };
  }

  const { error: memberError } = await supabase
    .from("team_members").insert({ team_id: invite.team_id, profile_id: invite.profile_id });
  if (memberError) throw memberError;

  const { error: updateError } = await supabase
    .from("team_invites").update({ status: "accepted" }).eq("id", inviteId);
  if (updateError) throw updateError;

  refreshTeamPages(invite.team_id);
  return { success: true };
}

export async function denyTeamInvite(inviteId: string) {
  const supabase = createServiceClient();
  const profileId = await resolveProfileId();

  const { data: invite } = await supabase
    .from("team_invites").select("profile_id, status").eq("id", inviteId).single();
  if (!invite) throw new Error("Invite not found");

  // Only the intended recipient can deny
  if (invite.profile_id !== profileId) throw new Error("This invite is not for you");
  if (invite.status !== "pending") throw new Error("This invite is no longer open");

  const { error } = await supabase
    .from("team_invites").update({ status: "denied" }).eq("id", inviteId);
  if (error) throw error;

  revalidatePath("/teams");
  return { success: true };
}

export async function requestToJoinTeam(teamId: string) {
  const supabase = createServiceClient();
  const profileId = await resolveProfileId();

  const { error } = await supabase
    .from("team_invites").insert({ team_id: teamId, profile_id: profileId, status: "pending_approval" });
  if (error) throw error;

  revalidatePath("/teams");
  return { success: true };
}

// ── Organizer Team Formation V2 ────────────────────────────────────
// Allows organizers to manually create teams and assign members for physical events.

export interface TeamFormationMember {
  profile_id: string
  full_name: string
  bh_id: string
  avatar_url: string | null
}

export interface EventTeam {
  id: string
  name: string
  member_count: number
  members: TeamFormationMember[]
}

/**
 * Fetch all registered attendees for an event with their profile data.
 * Only returns attendees who have not yet been assigned to a team for this event.
 */
export async function getUnassignedAttendees(eventId: string): Promise<TeamFormationMember[]> {
  await requireEventOrganizer(eventId);
  const supabase = createServiceClient();

  // Get all registered attendees for the event
  const { data: registrations } = await supabase
    .from("event_registrations")
    .select("profile_id")
    .eq("event_id", eventId);

  if (!registrations || registrations.length === 0) return [];

  const allAttendeeIds = registrations.map((r: { profile_id: string }) => r.profile_id);

  // Get profile data for attendees
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, full_name, bh_id, avatar_url")
    .in("id", allAttendeeIds);

  // Get IDs of attendees already on a team for this event
  const { data: existingTeamMembers } = await supabase
    .from("team_members")
    .select("profile_id")
    .in("profile_id", allAttendeeIds)
    .in("team_id", (
      await supabase.from("teams").select("id").eq("event_id", eventId)
    ).data?.map((t: { id: string }) => t.id) ?? []);

  const assignedIds = new Set(existingTeamMembers?.map((m: { profile_id: string }) => m.profile_id) ?? []);

  return ((profiles ?? []) as { id: string; full_name: string | null; bh_id: string | null; avatar_url: string | null }[])
    .filter((p) => !assignedIds.has(p.id))
    .map((p) => ({
      profile_id: p.id,
      full_name: p.full_name ?? "Unnamed",
      bh_id: p.bh_id ?? "",
      avatar_url: p.avatar_url,
    }));
}

/**
 * Fetch all teams for an event with their members.
 *
 * Reads member names and BH-IDs with the service role, so it carries the same
 * event-organizer (or maintainer) authorization as its write siblings —
 * which it previously had none of: any eventId returned any event's roster.
 */
export async function getEventTeams(eventId: string): Promise<EventTeam[]> {
  await requireEventOrganizer(eventId);
  const supabase = createServiceClient();

  const { data: teams } = await supabase
    .from("teams")
    .select("id, name")
    .eq("event_id", eventId)
    .order("created_at", { ascending: true });

  if (!teams || teams.length === 0) return [];

  const teamIds = teams.map((t: { id: string }) => t.id);

  const { data: members } = await supabase
    .from("team_members")
    .select("team_id, profile_id")
    .in("team_id", teamIds);

  const profileIds = [...new Set((members ?? []).map((m: { profile_id: string }) => m.profile_id))];

  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, full_name, bh_id, avatar_url")
    .in("id", profileIds);

  const profileMap = new Map((profiles ?? []).map((p: { id: string; full_name: string | null; bh_id: string | null; avatar_url: string | null }) => [p.id, p]));

  return (teams as { id: string; name: string }[]).map((team) => {
    const teamMemberRows = (members ?? []).filter((m: { team_id: string }) => m.team_id === team.id);
    const teamMembers: TeamFormationMember[] = teamMemberRows.map((m: { profile_id: string }) => {
      const p = profileMap.get(m.profile_id);
      return {
        profile_id: m.profile_id,
        full_name: p?.full_name ?? "Unnamed",
        bh_id: p?.bh_id ?? "",
        avatar_url: p?.avatar_url ?? null,
      };
    });

    return {
      id: team.id,
      name: team.name,
      member_count: teamMembers.length,
      members: teamMembers,
    };
  });
}

/**
 * Force-create a team for an event and optionally assign members.
 * Bypasses the normal invitation flow — organizer-only action.
 */
/**
 * Event organizer or maintainer only — enforced server-side because
 * these actions run with the service role. Throws otherwise.
 */
async function requireEventOrganizer(eventId: string): Promise<void> {
  const supabase = createServiceClient();
  const callerId = await resolveProfileId();
  const { data: event } = await supabase
    .from("events")
    .select("organizer_id")
    .eq("id", eventId)
    .single();
  if (await runsEvent(supabase, callerId, { id: eventId, organizer_id: (event as { organizer_id?: string } | null)?.organizer_id })) return;
  const { requireMaintainer } = await import("@/lib/actions/admin");
  await requireMaintainer();
}

export async function forceCreateTeam(
  eventId: string,
  teamName: string,
  memberIds: string[],
): Promise<{ success: boolean; team_id?: string; error?: string }> {
  const supabase = createServiceClient();

  const trimmedName = teamName.trim();
  if (!trimmedName) return { success: false, error: "Team name is required." };

  try {
    await requireEventOrganizer(eventId);
  } catch {
    return { success: false, error: "Only the event organizer can do this." };
  }

  // Create the team
  const { data: team, error: createError } = await supabase
    .from("teams")
    .insert({ name: trimmedName, event_id: eventId })
    .select("id")
    .single();

  if (createError || !team) {
    return { success: false, error: "Failed to create team." };
  }

  // Add members
  if (memberIds.length > 0) {
    const memberRows = memberIds.map((profileId) => ({
      team_id: team.id,
      profile_id: profileId,
      is_captain: false,
    }));

    const { error: memberError } = await supabase
      .from("team_members")
      .insert(memberRows);

    if (memberError) {
      // Clean up team if member insert fails
      await supabase.from("teams").delete().eq("id", team.id);
      return { success: false, error: "Failed to add members." };
    }
  }

  revalidatePath(`/dashboard/organizer/events/${eventId}/teams`);
  refreshTeamPages(team.id);
  return { success: true, team_id: team.id };
}

/**
 * Force-add a member to an existing team.
 * Bypasses the normal invitation flow — organizer-only action.
 */
export async function forceAddTeamMember(
  teamId: string,
  profileId: string,
): Promise<{ success: boolean; error?: string }> {
  const supabase = createServiceClient();

  const { data: team } = await supabase
    .from("teams")
    .select("event_id")
    .eq("id", teamId)
    .single();
  const eventId = (team as { event_id?: string } | null)?.event_id;
  if (!eventId) return { success: false, error: "Team not found." };
  try {
    await requireEventOrganizer(eventId);
  } catch {
    return { success: false, error: "Only the event organizer can do this." };
  }

  // Check if already a member
  const { data: existing } = await supabase
    .from("team_members")
    .select("id")
    .eq("team_id", teamId)
    .eq("profile_id", profileId)
    .single();

  if (existing) {
    return { success: false, error: "Already a member of this team." };
  }

  const { error } = await supabase
    .from("team_members")
    .insert({ team_id: teamId, profile_id: profileId, is_captain: false });

  if (error) {
    return { success: false, error: "Failed to add member." };
  }

  refreshTeamPages(teamId);
  return { success: true };
}

/** Null when it could not be read, which is not the same as "no". */
async function isCaptain(teamId: string, profileId: string): Promise<boolean | null> {
  const { data, error } = await createServiceClient()
    .from("team_members")
    .select("is_captain")
    .eq("team_id", teamId)
    .eq("profile_id", profileId)
    .maybeSingle();
  if (error) return null;
  return (data as { is_captain?: boolean } | null)?.is_captain === true;
}

/** The team's captain, the organizer of its event, or a maintainer. */
async function canRunTeam(teamId: string, callerId: string): Promise<boolean> {
  if (await isCaptain(teamId, callerId)) return true;
  const { data: team } = await createServiceClient().from("teams").select("event_id").eq("id", teamId).single();
  if (!team) return false;
  try {
    await requireEventOrganizer((team as { event_id: string }).event_id);
    return true;
  } catch {
    return false;
  }
}

/**
 * Remove a member from a team.
 */
export async function removeTeamMember(
  teamId: string,
  profileId: string,
): Promise<{ success: boolean; error?: string }> {
  const supabase = createServiceClient();
  const callerId = await resolveProfileId();

  // Enforced here (not just client-side) because this runs with the service
  // role. A member may take themselves off a team; a captain would leave it
  // with nobody in charge.
  const removesCaptain = await isCaptain(teamId, profileId);
  if (removesCaptain === null) return { success: false, error: "Failed to remove member." };
  if (profileId === callerId) {
    if (removesCaptain) {
      return { success: false, error: "You are the captain. Delete the team instead of leaving it." };
    }
  } else if (!(await canRunTeam(teamId, callerId))) {
    return { success: false, error: "Only the team captain or event organizer can remove members." };
  }

  // Whoever joined first takes over from a removed captain, so the team can
  // still manage itself. Promoted before the removal: a failure in between
  // leaves two captains, never none.
  if (removesCaptain) {
    const { data: next, error: nextError } = await supabase
      .from("team_members")
      .select("id")
      .eq("team_id", teamId)
      .neq("profile_id", profileId)
      .order("created_at")
      .limit(1)
      .maybeSingle();
    const { error: promoteError } = next
      ? await supabase.from("team_members").update({ is_captain: true }).eq("id", next.id)
      : { error: nextError };
    if (promoteError) return { success: false, error: "Failed to remove member." };
  }

  const { error } = await supabase
    .from("team_members")
    .delete()
    .eq("team_id", teamId)
    .eq("profile_id", profileId);

  if (error) {
    return { success: false, error: "Failed to remove member." };
  }

  refreshTeamPages(teamId);
  return { success: true };
}

/**
 * Delete a team and all its members.
 * Allowed for the team captain, the parent event's organizer, or a
 * maintainer — enforced here (not just client-side) because this runs
 * with the service role.
 */
export async function deleteTeam(
  teamId: string,
): Promise<{ success: boolean; error?: string }> {
  const supabase = createServiceClient();
  const callerId = await resolveProfileId();

  if (!(await canRunTeam(teamId, callerId))) {
    return { success: false, error: "Only the team captain or event organizer can delete this team." };
  }

  // A project still pointing at the team would block the delete below, after
  // the members were already gone.
  const { count, error: projectsError } = await supabase
    .from("projects")
    .select("id", { count: "exact", head: true })
    .eq("team_id", teamId);
  if (projectsError) return { success: false, error: "Failed to delete team." };
  if (count) {
    return { success: false, error: "This team has submitted a project, so it cannot be deleted." };
  }

  // Delete members first
  await supabase.from("team_members").delete().eq("team_id", teamId);
  // Delete the team
  const { error } = await supabase.from("teams").delete().eq("id", teamId);

  if (error) {
    return { success: false, error: "Failed to delete team." };
  }

  refreshTeamPages(teamId);
  return { success: true };
}
