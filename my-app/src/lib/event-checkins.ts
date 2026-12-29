import "server-only";
import { createServiceClient } from "@/utils/supabase";
import { logger } from "@/lib/logger";

// Internal accounts (the E2E login of migration 147 and the team's test member) are never counted.
const TEST_ACCOUNTS = "auth0_user_id.eq.auth0|6a5e7122c2878753ca07304e,bh_id.eq.BH-26-011";

/** How many people checked in at this event, or null when it cannot be read. */
export async function countCheckedIn(eventId: string): Promise<number | null> {
  const supabase = createServiceClient();
  const { data: tests, error: testsError } = await supabase.from("profiles").select("id").or(TEST_ACCOUNTS);
  let query = supabase
    .from("event_registrations")
    .select("id", { count: "exact", head: true })
    .eq("event_id", eventId)
    .eq("checked_in", true);
  const ids = ((tests ?? []) as { id: string }[]).map((t) => t.id);
  if (ids.length) query = query.not("profile_id", "in", `(${ids.join(",")})`);
  const { count, error } = await query;
  if (testsError || error) {
    logger.error("Error counting check-ins:", testsError ?? error);
    return null;
  }
  return count;
}
