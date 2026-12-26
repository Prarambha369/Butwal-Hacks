"use server";

// Reads the signed-in screens used to make with the public key. The database
// no longer allows that, so each one checks the session here.
// App pages only: a "use server" module breaks the static export.

import { auth0 } from "@/lib/auth0";
import { createServiceClient } from "@/utils/supabase";
import { requireMaintainer } from "@/lib/actions/admin";

const CARD_COLUMNS = "id, bh_id, full_name, avatar_url";

export interface ProfileCard {
  id: string;
  bh_id: string;
  full_name: string;
  avatar_url: string | null;
}

export interface MyProfile {
  id: string;
  bh_id: string | null;
  full_name: string | null;
  has_completed_onboarding: boolean | null;
}

/** The caller's own profile, or null when signed out or not yet created. */
export async function getMyProfile(): Promise<MyProfile | null> {
  const session = await auth0.getSession();
  if (!session?.user) return null;
  const { data } = await createServiceClient()
    .from("profiles")
    .select("id, bh_id, full_name, has_completed_onboarding")
    .eq("auth0_user_id", session.user.sub)
    .maybeSingle();
  return (data as MyProfile | null) ?? null;
}

async function isTeamMember(teamId: string): Promise<boolean> {
  const me = await getMyProfile();
  if (!me) return false;
  const { data, error } = await createServiceClient()
    .from("team_members")
    .select("id")
    .eq("team_id", teamId)
    .eq("profile_id", me.id)
    .maybeSingle();
  if (error) throw new Error("Could not check team membership");
  return !!data;
}

async function cardsFor(ids: string[]): Promise<ProfileCard[]> {
  if (ids.length === 0) return [];
  const { data, error } = await createServiceClient().from("profiles").select(CARD_COLUMNS).in("id", ids);
  if (error) throw new Error("Could not load member profiles");
  return (data ?? []) as ProfileCard[];
}

export interface MyTeam {
  id: string;
  name: string;
  event: string | null;
  members: (ProfileCard & { is_captain: boolean })[];
}

/** Every team the caller is on (one per event), newest first, with its members. */
export async function getMyTeams(): Promise<{ profileId: string | null; teams: MyTeam[] }> {
  const me = await getMyProfile();
  if (!me) return { profileId: null, teams: [] };
  const db = createServiceClient();
  const { data: mine, error } = await db.from("team_members").select("team_id").eq("profile_id", me.id);
  if (error) throw new Error("Could not load your teams");
  if (!mine?.length) return { profileId: me.id, teams: [] };
  const { data, error: teamsError } = await db
    .from("teams")
    .select(`id, name, events ( title ), team_members ( is_captain, profiles ( ${CARD_COLUMNS} ) )`)
    .in("id", mine.map((m) => m.team_id as string))
    .order("created_at", { ascending: false });
  if (teamsError) throw new Error("Could not load your teams");
  const rows = (data ?? []) as unknown as {
    id: string;
    name: string;
    events: { title: string } | null;
    team_members: { is_captain: boolean; profiles: ProfileCard }[];
  }[];
  return {
    profileId: me.id,
    teams: rows.map((t) => ({
      id: t.id,
      name: t.name,
      event: t.events?.title ?? null,
      members: t.team_members.map((m) => ({ ...m.profiles, is_captain: m.is_captain })),
    })),
  };
}

/** Join requests waiting on a team, for members of that team. */
export async function getTeamJoinRequests(teamId: string) {
  if (!(await isTeamMember(teamId))) return [];
  const { data, error } = await createServiceClient()
    .from("team_invites")
    .select("id, team_id, profile_id, status")
    .eq("team_id", teamId)
    .eq("status", "pending_approval");
  if (error) throw new Error("Could not load join requests");
  const rows = (data ?? []) as { id: string; team_id: string; profile_id: string; status: string }[];
  const cards = new Map((await cardsFor(rows.map((r) => r.profile_id))).map((c) => [c.id, c]));
  return rows.map((r) => ({ ...r, profiles: cards.get(r.profile_id) ?? null }));
}

export async function getMyPendingInvites() {
  const me = await getMyProfile();
  if (!me) return [];
  const { data, error } = await createServiceClient()
    .from("team_invites")
    .select("id, team_id, profile_id, status, created_at, teams ( name )")
    .eq("profile_id", me.id)
    .eq("status", "pending");
  if (error) throw new Error("Could not load invitations");
  return data ?? [];
}

/**
 * Member search for the invite dialog. Signed in only, public profiles only.
 *
 * Someone who knows a teammate's full BH-ID can still invite them while their
 * profile is private. BH-IDs are numbered in order, so anyone can guess one:
 * that answer carries the BH-ID alone, never the name or the photo.
 */
export async function searchHackers(query: string): Promise<ProfileCard[]> {
  if (!(await getMyProfile())) return [];
  // Drop characters with a meaning in a PostgREST or() filter or an ilike pattern.
  const term = String(query).replace(/[,()"\\%*]/g, "").trim().slice(0, 50);
  if (term.length < 2) return [];
  const db = createServiceClient();
  const { data, error } = await db
    .from("profiles")
    .select(CARD_COLUMNS)
    .eq("is_listed", true)
    .or(`full_name.ilike.%${term}%,bh_id.ilike.%${term}%`)
    .limit(5);
  if (error) throw new Error("Search failed");
  if (data?.length || !/^BH-\d+-\w+$/i.test(term)) return (data ?? []) as ProfileCard[];

  const { data: known } = await db.from("profiles").select("id, bh_id").eq("bh_id", term.toUpperCase()).maybeSingle();
  return known ? [{ id: known.id, bh_id: known.bh_id, full_name: known.bh_id, avatar_url: null }] : [];
}

export interface RegisteredEvent {
  id: string;
  title: string;
  end_date: string;
  is_published: boolean;
}

/** Events the caller registered for. */
export async function getMyRegisteredEvents(): Promise<RegisteredEvent[]> {
  const me = await getMyProfile();
  if (!me) return [];
  const db = createServiceClient();
  const { data: registrations, error } = await db
    .from("event_registrations")
    .select("event_id")
    .eq("profile_id", me.id);
  if (error) throw new Error("Could not load your registrations");
  const ids = (registrations ?? []).map((r) => r.event_id as string);
  if (ids.length === 0) return [];
  const { data, error: eventsError } = await db.from("events").select("id, title, end_date, is_published").in("id", ids);
  if (eventsError) throw new Error("Could not load your events");
  return (data ?? []) as RegisteredEvent[];
}

export async function getRecentAuditLogs() {
  await requireMaintainer();
  const { data } = await createServiceClient()
    .from("audit_logs")
    .select("id, actor_id, action, target_type, target_id, metadata, created_at")
    .order("created_at", { ascending: false })
    .limit(50); // the feed keeps 50; fewer would lose entries between polls
  return data ?? [];
}
