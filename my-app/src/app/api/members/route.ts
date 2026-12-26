import { NextResponse } from "next/server";
import { SITE_URL } from "@/lib/constants";
import { fetchExplorerMembers, fetchMentors, type Directory } from "@/lib/members";
import { createServiceClient } from "@/utils/supabase";

/**
 * GET /api/members: the public profiles behind /explore and /mentors.
 *
 * Those two pages are static files on the marketing site. Names built into them
 * would stay until the next deploy after a member goes private, so the browser
 * asks here instead. Cached for a minute; setProfileListed clears it at once.
 * The request is never read, so the route stays cached and only the marketing
 * site may call it from another origin.
 */
export const revalidate = 60;

export async function GET() {
  const supabase = createServiceClient();
  const [members, mentors] = await Promise.all([fetchExplorerMembers(supabase), fetchMentors(supabase)]);
  return NextResponse.json({ members, mentors } satisfies Directory, {
    headers: { "Access-Control-Allow-Origin": SITE_URL },
  });
}
