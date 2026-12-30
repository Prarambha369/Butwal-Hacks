/**
 * Is there anything left for "Close & Issue Certificates" to do? Closing also
 * unpublishes, which would take a finished event off the public site.
 */
import { hasEnded } from "@/lib/event-status";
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
  // shortcut: one page of rows (1000); page both reads if an event ever gets that big.
  const [attended, certificates] = await Promise.all([
    db.from("event_registrations").select("profile_id").eq("event_id", event.id).eq("attended", true),
    db.from("certificates").select("profile_id").eq("event_id", event.id),
  ]);
  if (attended.error || certificates.error) throw new Error("Could not check the event's certificates");
  return finishedLabel(
    event.end_date,
    (attended.data ?? []).map((r) => r.profile_id as string),
    (certificates.data ?? []).map((r) => r.profile_id as string),
  );
}
