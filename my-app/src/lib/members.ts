// ─── Member Profile Types ─────────────────────────────────────────

export interface ExplorerMember {
  bhId: string
  name: string
  role: "Builder" | "Mentor" | "Organizer" | "Sponsor"
  avatarUrl?: string | null
  bio: string
  skills: string[]
  projects: number
  events: number
  joined: string
  /** Opt-in flags from profiles (migration 031) — directory filter facets. */
  openToMentor: boolean
  lookingForTeam: boolean
  socials?: Record<string, string>
  githubUrl?: string | null
  websiteUrl?: string | null
  linkedinUrl?: string | null
}

// ─── Server-side Fetcher ──────────────────────────────────────────
// Queries Supabase for real profiles. Used by the explore page (server).
// Falls back to empty array when DB is unreachable.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { MentorProfile } from "@/lib/mentor-types";

/** What GET /api/members returns: public profiles only. */
export interface Directory {
  members: ExplorerMember[]
  mentors: MentorProfile[]
}

export async function fetchMentors(supabase: SupabaseClient): Promise<MentorProfile[]> {
  const { data } = await supabase
    .from("profiles")
    .select("bh_id, full_name, avatar_url, bio, skills, cal_com_url, socials")
    .eq("open_to_mentor", true)
    .eq("is_listed", true)
    .not("bh_id", "is", null)
    .order("full_name", { ascending: true })
    .limit(50);
  return (data ?? []) as MentorProfile[];
}

/**
 * DB roles are lowercase ('hacker', 'mentor', 'organizer', 'maintainer').
 * The directory speaks Builder/Mentor/Organizer/Sponsor, so normalize once
 * here — stats, role filter, and card pills all read ExplorerMember.role.
 */
export function toDisplayRole(dbRole: string | null): ExplorerMember["role"] {
  switch ((dbRole ?? "").toLowerCase()) {
    case "mentor":
      return "Mentor";
    case "organizer":
    case "maintainer":
      return "Organizer";
    case "sponsor":
      return "Sponsor";
    default:
      return "Builder";
  }
}

interface ProfileRow {
  id: string
  bh_id: string
  full_name: string
  role: string | null
  bio: string | null
  skills: string[] | null
  created_at: string
  looking_for_team?: boolean | null
  open_to_mentor?: boolean | null
  avatar_url?: string | null
  socials?: Record<string, string> | null
}

export async function fetchExplorerMembers(
  supabase: SupabaseClient,
): Promise<ExplorerMember[]> {
  const { data: profiles, error } = await supabase
    .from("profiles")
    .select(`
      id,
      bh_id,
      full_name,
      role,
      bio,
      skills,
      created_at,
      open_to_mentor,
      looking_for_team,
      avatar_url,
      socials
    `)
    .not("bh_id", "is", null)
    .eq("is_listed", true)
    .limit(100);

  if (error || !profiles) {
    console.error("Failed to fetch explorer members:", error?.message);
    return [];
  }

  // Batch-fetch project counts and event registrations for all returned profile
  // IDs. One pass per result set into a Map (O(n+m)) — the previous per-profile
  // `.filter()` scan was quadratic in (profiles × rows) and only stayed cheap
  // because both sides were ~100 rows.
  const profileIds = profiles.map((p: ProfileRow) => p.id);
  const projectCounts = new Map<string, number>();
  const eventCounts = new Map<string, number>();

  if (profileIds.length > 0) {
    const [projectAgg, eventAgg] = await Promise.all([
      supabase.from("projects").select("profile_id").in("profile_id", profileIds),
      supabase.from("event_registrations").select("profile_id").in("profile_id", profileIds),
    ]);

    for (const row of projectAgg.data ?? []) {
      const pid = row.profile_id;
      projectCounts.set(pid, (projectCounts.get(pid) ?? 0) + 1);
    }
    for (const row of eventAgg.data ?? []) {
      const pid = row.profile_id;
      eventCounts.set(pid, (eventCounts.get(pid) ?? 0) + 1);
    }
  }

  return (profiles as ProfileRow[]).map((p) => {
    const name = p.full_name || "Unnamed";
    const socials = p.socials ?? {};
    const githubRaw = socials.github;
    const websiteRaw = socials.website;
    const linkedinRaw = socials.linkedin;
    const githubUrl = normalizeGitHubUrl(githubRaw);
    const websiteUrl = normalizeUrl(websiteRaw);
    const linkedinUrl = normalizeLinkedInUrl(linkedinRaw);

    return {
      bhId: p.bh_id || "",
      name,
      role: toDisplayRole(p.role),
      avatarUrl: p.avatar_url || null,
      bio: p.bio || "",
      skills: p.skills || [],
      projects: projectCounts.get(p.id) || 0,
      events: eventCounts.get(p.id) || 0,
      joined: p.created_at ? p.created_at.slice(0, 7) : "",
      openToMentor: p.open_to_mentor === true,
      lookingForTeam: p.looking_for_team === true,
      socials: Object.keys(socials).length > 0 ? socials : undefined,
      githubUrl,
      websiteUrl,
      linkedinUrl,
    };
  });
}

// ─── URL normalization helpers ──────────────────────────────────

function normalizeUrl(value: string | undefined | null): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^mailto:/i.test(trimmed)) return trimmed;
  if (/^tel:/i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function normalizeGitHubUrl(value: string | undefined | null): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      if (url.hostname === 'github.com' || url.hostname.endsWith('.github.com')) {
        return url.toString();
      }
    } catch {
      // fall through to handle bare handles below
    }
  }
  if (/^@[\w-]+$/i.test(trimmed)) {
    return `https://github.com/${trimmed.slice(1)}`;
  }
  if (/^[\w-]+$/i.test(trimmed)) {
    return `https://github.com/${trimmed}`;
  }
  return undefined;
}

function normalizeLinkedInUrl(value: string | undefined | null): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      if (url.hostname === 'linkedin.com' || url.hostname.endsWith('.linkedin.com')) {
        return url.toString();
      }
    } catch {
      // fall through
    }
  }
  if (/^@[\w-]+$/i.test(trimmed)) {
    return `https://linkedin.com/in/${trimmed.slice(1)}`;
  }
  if (/^[\w-]+(-[\w-]+)*$/i.test(trimmed)) {
    return `https://linkedin.com/in/${trimmed}`;
  }
  return undefined;
}

// ─── Explore Totals (database counts) ─────────────────────────────

/**
 * The organization's own profile, not a person. Excluded from the member
 * total shown on /explore.
 */
export const ORG_ACCOUNT_BH_ID = "BH-26-001";

export interface ExploreTotals {
  /** null when the query failed, so the hero can hide that tile. */
  members: number | null;
  builders: number | null;
  projects: number | null;
  events: number | null;
  sponsors: number | null;
}

type CountResult = { count: number | null; error: unknown };

function countOrNull(result: CountResult): number | null {
  return result.error ? null : (result.count ?? null);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/**
 * Totals for the /explore hero, counted in the database instead of derived
 * from the public directory: members include private profiles (minus the org
 * account), builders are distinct people attached to a project as owner or
 * team member, and events are published only.
 */
export async function fetchExploreTotals(supabase: SupabaseClient): Promise<ExploreTotals> {
  const [members, builders, projects, events, sponsors] = await Promise.all([
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .not("bh_id", "is", null)
      .neq("bh_id", ORG_ACCOUNT_BH_ID),
    fetchBuilderCount(supabase),
    supabase
      .from("projects")
      .select("id", { count: "exact", head: true }),
    supabase
      .from("events")
      .select("id", { count: "exact", head: true })
      .eq("is_published", true),
    supabase
      .from("sponsor_profiles")
      .select("id", { count: "exact", head: true }),
  ]);

  return {
    members: countOrNull(members),
    builders,
    projects: countOrNull(projects),
    events: countOrNull(events),
    sponsors: countOrNull(sponsors),
  };
}

async function fetchBuilderCount(supabase: SupabaseClient): Promise<number | null> {
  const { data, error } = await supabase
    .from("projects")
    .select("profile_id, teams ( team_members ( profile_id ) )");
  if (error || !Array.isArray(data)) return null;

  const people = new Set<string>();
  for (const row of data as unknown[]) {
    if (!isRecord(row)) continue;
    if (typeof row.profile_id === "string") people.add(row.profile_id);
    const teams = row.teams;
    const team = Array.isArray(teams) ? teams[0] : teams;
    if (!isRecord(team)) continue;
    const members = team.team_members;
    if (!Array.isArray(members)) continue;
    for (const member of members) {
      if (isRecord(member) && typeof member.profile_id === "string") {
        people.add(member.profile_id);
      }
    }
  }
  return people.size;
}

// ─── Search & Filter Utilities ────────────────────────────────────

type ExplorerFilters = {
  role?: ExplorerMember["role"] | "All"
  query?: string
  sortBy?: "featured" | "activity" | "projects" | "name" | "joined"
  /** Opt-in availability facets (profiles columns from migration 031). */
  openToMentor?: boolean
  lookingForTeam?: boolean
}

export function filterMembers(
  members: ExplorerMember[],
  filters: ExplorerFilters,
): ExplorerMember[] {
  let results = [...members];

  // Filter by role
  if (filters.role && filters.role !== "All") {
    results = results.filter((m) => m.role === filters.role);
  }

  // Search by BH-ID, name, skills, or bio
  if (filters.query && filters.query.trim()) {
    const q = filters.query.toLowerCase().trim();
    results = results.filter(
      (m) =>
        m.bhId.toLowerCase().includes(q) ||
        m.name.toLowerCase().includes(q) ||
        m.skills.some((s) => s.toLowerCase().includes(q)) ||
        m.bio.toLowerCase().includes(q),
    );
  }

  // Availability facets — only applied when enabled so an unchecked box
  // never hides anyone
  if (filters.openToMentor) {
    results = results.filter((m) => m.openToMentor);
  }
  if (filters.lookingForTeam) {
    results = results.filter((m) => m.lookingForTeam);
  }

  // Sort
  if (filters.sortBy) {
    results.sort((a, b) => {
      switch (filters.sortBy) {
        // The showcase order: activity first, then the client layer on top of
        // it re-ranks opt-in members and mentors. Kept distinct from
        // "activity" so choosing Most Active means strictly activity.
        case "featured":
        case "activity":
          return (b.projects + b.events) - (a.projects + a.events);
        case "projects":
          return b.projects - a.projects;
        case "name":
          return a.name.localeCompare(b.name);
        case "joined":
          return b.joined.localeCompare(a.joined);
        default:
          return 0;
      }
    });
  }

  return results;
}
