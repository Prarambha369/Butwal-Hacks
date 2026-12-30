// Plain server module, not "use server": nothing here is callable from the browser.
import { cache } from "react"
import type { Project } from "@/lib/supabase-types"
import { createServiceClient } from "@/utils/supabase"

export interface Contributor {
  id: string
  full_name: string | null
  avatar_url: string | null
  bh_id: string | null
}

/**
 * A project for its public page, or null when there is none with this id.
 * Cached per request, so the page and its metadata share one read.
 */
export const getProjectDetails = cache(async (id: string) => {
  const supabase = createServiceClient();
  const person = "id, full_name, avatar_url, bh_id, is_listed";

  const { data, error } = await supabase
    .from('projects')
    .select(`
      *,
      profiles ( ${person} ),
      teams ( id, name, team_members ( profiles ( ${person} ) ) ),
      events ( title, slug, is_published ),
      project_likes ( count )
    `)
    .eq('id', id)
    .maybeSingle();

  // 22P02: the address does not hold an id at all. The other code is a build or
  // preview without database keys. Any other error is a real failure, and must
  // not be cached as "Page not found".
  if (error && !["22P02", "SUPABASE_NOT_CONFIGURED"].includes(error.code)) throw error;
  if (!data) return null;

  const { profiles, teams, events, ...project } = data as unknown as ProjectRow;
  const members = teams?.team_members.flatMap((m) => m.profiles ?? []) ?? [];
  const everyone = members.length > 0 ? members : profiles ? [profiles] : [];
  return {
    ...project,
    team: teams && { id: teams.id, name: teams.name },
    event: events?.is_published ? { title: events.title, slug: events.slug } : null,
    // Only people who chose to be listed are named on this public page.
    contributors: everyone.filter((p) => p.is_listed),
    contributorCount: everyone.length,
  };
});

type Person = Contributor & { is_listed: boolean | null }

type ProjectRow = Project & {
  profiles: Person | null
  teams: { id: string; name: string; team_members: { profiles: Person | null }[] } | null
  events: { title: string; slug: string | null; is_published: boolean } | null
}
