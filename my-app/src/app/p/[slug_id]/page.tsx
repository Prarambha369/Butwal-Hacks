import { notFound } from "next/navigation";
import { createServiceClient } from "@/utils/supabase";
import { buildPageMetadata } from "@/lib/seo";
import { Metadata } from "next";
import ProfileClient from "@/components/hacker-id/profile-client";
import { getUserProjects } from "@/lib/project-reads";
import BreadcrumbJsonLd from "@/components/seo/breadcrumb-json-ld";

// ISR: cache profile for 60s, revalidate on next request if stale.
// Gives static speed for recruiters browsing profiles while keeping
// data fresh enough for recent Trust Marker changes.
export const revalidate = 60;

// Public means "people can open it", not "search engines keep a copy": many
// members are under 18, and a page they switch off must not live on in Google.
const robots = { index: false, follow: false };

type Props = {
  params: Promise<{ slug_id: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug_id } = await params;
  const supabase = createServiceClient();

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, bh_id")
    .eq("bh_id", slug_id)
    .eq("is_listed", true)
    .single();

  if (!profile) {
    return buildPageMetadata({
      title: "Profile Not Found",
      description: "No Hacker ID like that here. Double-check the link.",
      path: `/p/${slug_id}`,
      robots,
    });
  }

  return buildPageMetadata({
    title: `${profile.full_name} | Hacker ID ${profile.bh_id}`,
    description: `Verified work profile of ${profile.full_name} (${profile.bh_id}), Butwal Hacks member.`,
    path: `/p/${slug_id}`,
    robots,
  });
}

export default async function ProfilePage({ params }: Props) {
  const { slug_id } = await params;
  const supabase = createServiceClient();

  // Explicit public allowlist — never select("*") on profiles with the service
  // role key: email, is_suspended, and other private columns would be shipped
  // to the browser. Only fields the public profile renders belong here.
  const { data: profile, error } = await supabase
    .from("profiles")
    .select(`
      id, full_name, bh_id, role, bio, avatar_url, socials, ai_summary, github_username,
      trust_markers!trust_markers_profile_id_fkey (
        id, title, description, type, is_revoked, revocation_reason, created_at,
        events ( title, start_date )
      )
    `)
    .eq("bh_id", slug_id)
    // Private profiles 404 exactly like a missing ID.
    .eq("is_listed", true)
    .single();

  if (error || !profile) {
    notFound();
  }

  const projects = await getUserProjects(profile.id);

  // No GitHub activity fetch here: ProfileClient never rendered it, so the
  // await only sat in front of first paint -- up to five seconds of GitHub
  // latency on a page whose whole job is to render quickly for recruiters.

  return (
    <main className="min-h-dvh bg-background pt-24 pb-12 px-6 md:px-20">
      {/* No /p index page: the trail is Home > profile. */}
      <BreadcrumbJsonLd crumbs={[{ name: profile.full_name?.trim() || profile.bh_id, path: `/p/${profile.bh_id}` }]} />
      <ProfileClient
        profile={profile}
        projects={projects}
      />
    </main>
  );
}

// An empty list makes this dynamic segment ISR instead of per-request:
// pages are rendered on demand, never at build time.
export async function generateStaticParams(): Promise<{ slug_id: string }[]> {
  return [];
}
