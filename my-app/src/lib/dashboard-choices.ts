import { cache } from "react";
import { auth0 } from "@/lib/auth0";
import { accessSubjectFor, openDashboards, type DashboardId } from "@/lib/dashboard-access";
import { createServiceClient } from "@/utils/supabase";

export interface DashboardChoices {
  open: DashboardId[];
  /** Null when asking for organizer access makes no sense for this person. */
  organizerRequest: "available" | "pending" | null;
}

/**
 * What the dashboard switch may offer the signed-in person. Server only.
 * It decides what is shown; the layouts and the proxy still decide access.
 */
export const getDashboardChoices = cache(async (): Promise<DashboardChoices> => {
  const session = await auth0.getSession();
  const userId = session?.user?.sub;
  if (!userId) return { open: ["hacker"], organizerRequest: null };

  const db = createServiceClient();
  const { data: profile } = await db.from("profiles").select("id, role").eq("auth0_user_id", userId).single();
  const role = profile?.role as string | undefined;

  const events =
    role === "organizer"
      ? await db.from("events").select("created_at, end_date").eq("organizer_id", profile?.id ?? "none")
      : null;
  // An unreadable timeline refuses organizer access, as the organizer layout does.
  const open = openDashboards(accessSubjectFor(session.user, profile), events?.data ?? [])
    .filter((d) => d !== "organizer" || !events?.error);

  if (role !== "hacker" && role !== "lead" && role !== "sponsor") return { open, organizerRequest: null };

  const { data: pending } = await db
    .from("role_requests")
    .select("id")
    .eq("auth0_user_id", userId)
    .eq("requested_role", "organizer")
    .eq("status", "pending")
    .maybeSingle();
  return { open, organizerRequest: pending ? "pending" : "available" };
});
