import { notFound } from "next/navigation";
import { createServiceClient } from "@/utils/supabase";
import { buildPageMetadata } from "@/lib/seo";
import { Metadata } from "next";
import ProfileClient from "@/components/hacker-id/profile-client";
import { getPublicProfile } from "@/lib/profile-public";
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
  const profile = await getPublicProfile(slug_id);
  if (!profile) notFound();

  return (
    <main className="min-h-dvh bg-background px-4 pb-16 sm:px-6">
      {/* No /p index page: the trail is Home > profile. */}
      <BreadcrumbJsonLd crumbs={[{ name: profile.name, path: `/p/${profile.bhId}` }]} />
      <ProfileClient profile={profile} />
    </main>
  );
}

// An empty list makes this dynamic segment ISR instead of per-request:
// pages are rendered on demand, never at build time.
export async function generateStaticParams(): Promise<{ slug_id: string }[]> {
  return [];
}
