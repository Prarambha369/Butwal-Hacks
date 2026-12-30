import { cache } from 'react';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { CalendarDays, Camera } from 'lucide-react';
import { createServiceClient } from '@/utils/supabase';
import TeamPortfolio from '@/components/teams/team-portfolio';
import type { Profile } from '@/lib/supabase-types';
import RelatedLinks from '@/components/home/related-links';
import { blogPosts, initiatives, getRelatedByTags } from '@/lib/content';
import { buildPageMetadata } from "@/lib/seo"
import { cloudinaryUrl } from "@/lib/utils"


type TeamEvent = { title: string; slug: string | null; is_published: boolean };

/** What the public page shows, or null. Cached so the metadata shares the read. */
const loadTeam = cache(async (team_id: string) => {
  const supabase = createServiceClient();

  const { data, error } = await supabase
    .from('teams')
    .select('id, name, events ( title, slug, is_published )')
    .eq('id', team_id)
    .single();

  if (error || !data) return null;

  const [{ data: memberRows, error: membersError }, { data: projects, error: projectsError }] = await Promise.all([
    supabase
      .from('team_members')
      .select('profiles!inner ( id, bh_id, full_name, avatar_url, is_listed )')
      .eq('team_id', team_id),
    supabase
      .from('projects')
      .select('id, title, description, cover_image, tech_stack')
      .eq('team_id', team_id)
      .order('created_at', { ascending: false }),
  ]);
  // This page is cached, so a failed read must not be kept as an empty team.
  if (membersError || projectsError) throw new Error('Could not load this team');
  // Only members who chose to be listed are named on this public page.
  const everyone = (memberRows ?? []).map(
    (row) => row.profiles as unknown as Pick<Profile, 'id' | 'bh_id' | 'full_name' | 'avatar_url' | 'is_listed'>,
  );
  const listed = everyone.filter((member) => member.is_listed);

  const team = data as unknown as {
    id: string;
    name: string;
    events: TeamEvent | TeamEvent[] | null;
  };
  const event = Array.isArray(team.events) ? team.events[0] ?? null : team.events;

  return { team, event, listed, memberCount: everyone.length, projects: projects ?? [] };
});

export async function generateMetadata({ params }: { params: Promise<{ team_id: string }> }) {
  const { team_id } = await params;
  const loaded = await loadTeam(team_id);
  const project = loaded?.projects[0];
  // Unpublished event names stay out of search results and share cards.
  const event = loaded?.event?.is_published ? loaded.event.title : null;
  let description = "A student hackathon team at Butwal Hacks. See members and their projects.";
  if (loaded && project) description = `${loaded.team.name} built ${project.title}${event ? ` at ${event}` : ""}.`;
  else if (loaded && event) description = `${loaded.team.name} is a team at ${event}.`;
  return buildPageMetadata({
    title: loaded?.team.name ?? "Team",
    description,
    path: `/teams/${team_id}`,
    image: project?.cover_image ? { url: cloudinaryUrl(project.cover_image, 1200), alt: project.title } : undefined,
  });
}

export default async function TeamPortfolioPage({ params }: { params: Promise<{ team_id: string }> }) {
  const { team_id } = await params;
  const loaded = await loadTeam(team_id);
  if (!loaded) notFound();
  const { team, event, listed, memberCount, projects } = loaded;

  return (
    <div className="min-h-dvh bg-background text-primary pt-24 pb-20 px-4">
      <div className="max-w-6xl mx-auto space-y-12">
        {event && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-border bg-surface px-5 py-4">
            <span className="inline-flex items-center gap-2 text-sm font-bold text-primary">
              <CalendarDays className="w-4 h-4 text-primary-red" />
              {event.slug ? (
                <Link prefetch={false} href={`/events/${event.slug}`} className="hover:text-primary-red transition-colors">
                  {event.title}
                </Link>
              ) : (
                event.title
              )}
            </span>
            <Link
              prefetch={false}
              href="/gallery"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground hover:text-primary-red transition-colors"
            >
              <Camera className="w-3.5 h-3.5" /> Event photos
            </Link>
          </div>
        )}
        <TeamPortfolio name={team.name} members={listed} memberCount={memberCount} projects={projects} />

        <RelatedLinks
          title="Continue Reading"
          links={[
            ...getRelatedByTags(blogPosts, []).map((p) => ({
              title: p.title,
              description: p.excerpt,
              href: `/blog/${p.slug}`,
              image: p.cover_image,
              meta: p.publishedAt,
            })),
            ...getRelatedByTags(
              initiatives.filter((i) => i.status === "active"),
              [],
              { max: 2 },
            ).map((i) => ({
              title: i.name,
              description: i.summary,
              href: `/initiatives/${i.slug}`,
              meta: "Active Initiative",
            })),
          ]}
        />
      </div>
    </div>
  );
}

// ISR: rendered on first request, then served from the CDN and refreshed
// in the background at most every 60 seconds. Nothing here depends on the
// visitor, so a per-request render was pure server CPU.
export const revalidate = 60;
// An empty list makes this dynamic segment ISR instead of per-request:
// pages are rendered on demand, never at build time.
export async function generateStaticParams(): Promise<{ team_id: string }[]> {
  return [];
}
