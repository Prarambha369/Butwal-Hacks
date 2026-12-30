/**
 * Is there anything left for "Close & Issue Certificates" to do? Closing also
 * unpublishes, which would take a finished event off the public site.
 */
import { hasEnded } from "@/lib/event-status";
import { readAllPages } from "@/lib/read-all-pages";
import type { createServiceClient } from "@/utils/supabase";

export function finishedLabel(
  endDate: string,
  attendedIds: readonly string[],
  certifiedIds: readonly string[],
  now = Date.now(),
): "Certificates already issued" | "Event finished" | null {
  if (!hasEnded({ end_date: endDate }, now)) return null;
  const certified = new Set(certifiedIds);
  if (!attendedIds.every((id) => certified.has(id))) return null;
  return certified.size ? "Certificates already issued" : "Event finished";
}

/** finishedLabel() for a stored event. Throws when the rows cannot be read. */
export async function eventFinishedLabel(
  db: ReturnType<typeof createServiceClient>,
  event: { id: string; end_date: string },
) {
  if (!hasEnded(event)) return null;
  const read = (table: "event_registrations" | "certificates") =>
    readAllPages<{ id: string; profile_id: string }>(table, (row) => row.id, (from, to) => {
      let query = db.from(table).select("id, profile_id", { count: "exact" }).eq("event_id", event.id);
      if (table === "event_registrations") query = query.eq("attended", true);
      return query.order("id").range(from, to);
    });
  const [attended, certificates] = await Promise.all([read("event_registrations"), read("certificates")]);
  return finishedLabel(
    event.end_date,
    attended.map((r) => r.profile_id),
    certificates.map((r) => r.profile_id),
  );
}
