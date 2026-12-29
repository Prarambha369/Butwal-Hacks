import "server-only";
import { createServiceClient } from "@/utils/supabase";
import { logger } from "@/lib/logger";
import { isCertificateActive } from "@/lib/verify/resolve";
import { displayPhotoUrl } from "@/lib/cloudinary-url";

// Everything /p/[slug_id] shows. It runs with the service role and its result is
// sent to the browser, so every field here is one a visitor may read.

export type PublicProfile = {
  id: string;
  bhId: string;
  name: string;
  role: string;
  bio: string;
  avatarUrl: string | null;
  bannerUrl: string | null;
  socials: { label: string; url: string }[];
  aiSummary: string | null;
  events: {
    id: string;
    title: string;
    slug: string | null;
    date: string | null;
    registered: boolean;
    checkedIn: boolean;
    teams: { id: string; name: string }[];
    prizes: string[];
  }[];
  projects: {
    id: string;
    title: string;
    description: string | null;
    cover: string | null;
    github: string | null;
    teamId: string | null;
    eventId: string | null;
  }[];
  certificates: { event: string; award: string | null; claimed: boolean; href: string | null }[];
  photos: { id: string; src: string; event: string }[];
  markers: { id: string; title: string; description: string | null; isRevoked: boolean; revocationReason: string | null }[];
};

const SOCIAL_LABELS = { github: "GitHub", linkedin: "LinkedIn", twitter: "Twitter", website: "Website" } as const;

/** PostgREST returns a to-one embed as an object, but types it as a list. */
function one<T>(value: T | T[] | null | undefined): T | null {
  return Array.isArray(value) ? (value[0] ?? null) : (value ?? null);
}

/** A failed list read leaves that section empty instead of failing the page. */
function rows<T>(what: string, result: { data: unknown; error: unknown }): T[] {
  if (result.error) logger.error(`Public profile: could not read ${what}:`, result.error);
  return (result.data ?? []) as T[];
}

type ProfileRow = {
  id: string;
  full_name: string | null;
  bh_id: string;
  role: string | null;
  bio: string | null;
  avatar_url: string | null;
  socials: Record<string, string> | null;
  ai_summary: string | null;
  is_claimed: boolean | null;
  trust_markers: { id: string; title: string; description: string | null; is_revoked: boolean; revocation_reason: string | null }[] | null;
};

/** Null for a missing or private profile. */
export async function getPublicProfile(bhId: string): Promise<PublicProfile | null> {
  const supabase = createServiceClient();

  // Explicit public allowlist, never select("*"): email and other private columns stay here.
  const { data, error } = await supabase
    .from("profiles")
    .select(`
      id, full_name, bh_id, role, bio, avatar_url, socials, ai_summary, is_claimed,
      trust_markers!trust_markers_profile_id_fkey ( id, title, description, is_revoked, revocation_reason )
    `)
    .eq("bh_id", bhId)
    // Private profiles 404 exactly like a missing ID.
    .eq("is_listed", true)
    .single();
  if (error || !data) return null;
  const profile = data as unknown as ProfileRow;

  const [bannerResult, membershipResult, registrationResult, certificateResult, photoResult] = await Promise.all([
    // Read on its own: before migration 162 the column is missing and only the banner is lost.
    supabase.from("profiles").select("banner_url").eq("id", profile.id).maybeSingle(),
    supabase.from("team_members").select("team_id, teams ( name, event_id )").eq("profile_id", profile.id),
    supabase.from("event_registrations").select("event_id, checked_in").eq("profile_id", profile.id),
    supabase
      .from("certificates")
      .select("certificate_number, award, status, event_id, events ( title )")
      .eq("profile_id", profile.id)
      .order("issue_date", { ascending: false }),
    supabase
      .from("photos")
      .select("id, url, optimized_transform, events ( title )")
      .eq("uploader_id", profile.id)
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(24),
  ]);

  const teams = rows<{ team_id: string; teams: unknown }>("teams", membershipResult).map((m) => {
    const team = one(m.teams as { name: string; event_id: string | null } | null);
    return { id: m.team_id, name: team?.name ?? "", eventId: team?.event_id ?? null };
  });
  const registrations = rows<{ event_id: string; checked_in: boolean | null }>("registrations", registrationResult);
  const registered = registrations.map((r) => r.event_id);
  const certificates = rows<{
    certificate_number: string | null;
    award: string | null;
    status: string | null;
    event_id: string | null;
    events: unknown;
  }>("certificates", certificateResult).filter((c) => isCertificateActive(c.status));

  // A certificate or a team proves attendance; a registration alone counts once the event has started.
  const proven = new Set([...certificates.map((c) => c.event_id), ...teams.map((t) => t.eventId)].filter(Boolean));
  const eventIds = [...new Set([...registered, ...proven])] as string[];
  const teamIds = teams.map((t) => t.id);

  let projectQuery = supabase.from("projects").select("id, title, description, cover_image, github_url, team_id, event_id");
  projectQuery = teamIds.length
    ? projectQuery.or(`profile_id.eq.${profile.id},team_id.in.(${teamIds.join(",")})`)
    : projectQuery.eq("profile_id", profile.id);

  const [eventResult, projectResult] = await Promise.all([
    eventIds.length
      ? supabase
          .from("events")
          .select("id, title, slug, start_date")
          .in("id", eventIds)
          .eq("is_published", true)
          .order("start_date", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
    projectQuery.order("created_at", { ascending: false }),
  ]);

  const now = Date.now();
  const claimed = profile.is_claimed === true;
  const banner = bannerResult.data as { banner_url?: string | null } | null;

  return {
    id: profile.id,
    bhId: profile.bh_id,
    name: profile.full_name?.trim() || profile.bh_id,
    role: profile.role ?? "hacker",
    bio: profile.bio ?? "",
    // Generated drawings are guesses at how someone looks; initials are shown instead.
    avatarUrl: profile.avatar_url && !profile.avatar_url.includes("api.dicebear.com") ? profile.avatar_url : null,
    bannerUrl: banner?.banner_url ?? null,
    socials: Object.entries(SOCIAL_LABELS).flatMap(([key, label]) => {
      const url = profile.socials?.[key];
      return url && /^https?:\/\//i.test(url) ? [{ label, url }] : [];
    }),
    aiSummary: profile.ai_summary || null,
    // Everything under an event is matched by id: this person's registration, team and certificate.
    events: rows<{ id: string; title: string; slug: string | null; start_date: string | null }>("events", eventResult)
      .filter((e) => proven.has(e.id) || (e.start_date && Date.parse(e.start_date) <= now))
      .map((e) => ({
        id: e.id,
        title: e.title,
        slug: e.slug,
        date: e.start_date,
        registered: registered.includes(e.id),
        checkedIn: registrations.some((r) => r.event_id === e.id && r.checked_in === true),
        teams: teams.filter((t) => t.eventId === e.id && t.name).map((t) => ({ id: t.id, name: t.name })),
        prizes: certificates.flatMap((c) => (c.event_id === e.id && c.award?.trim() ? [c.award.trim()] : [])),
      })),
    projects: rows<{
      id: string;
      title: string;
      description: string | null;
      cover_image: string | null;
      github_url: string | null;
      team_id: string | null;
      event_id: string | null;
    }>("projects", projectResult).map((p) => ({
      id: p.id,
      title: p.title,
      description: p.description,
      cover: p.cover_image,
      github: p.github_url && /^https?:\/\//i.test(p.github_url) ? p.github_url : null,
      teamId: p.team_id,
      eventId: p.event_id ?? teams.find((t) => t.id === p.team_id)?.eventId ?? null,
    })),
    // Claim first: until then no link and no number leaves the server.
    certificates: certificates.map((c) => ({
      event: one(c.events as { title: string } | null)?.title ?? "Butwal Hacks event",
      award: c.award?.trim() || null,
      claimed,
      href: claimed && c.certificate_number ? `/verify/${encodeURIComponent(c.certificate_number)}` : null,
    })),
    photos: rows<{ id: string; url: string; optimized_transform: string | null; events: unknown }>("photos", photoResult).map(
      (p) => ({
        id: p.id,
        src: displayPhotoUrl(p.url, p.optimized_transform, 600),
        event: one(p.events as { title: string } | null)?.title ?? "Butwal Hacks event",
      }),
    ),
    markers: (profile.trust_markers ?? []).map((m) => ({
      id: m.id,
      title: m.title,
      description: m.description,
      isRevoked: m.is_revoked,
      revocationReason: m.revocation_reason,
    })),
  };
}
