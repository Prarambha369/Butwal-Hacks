/**
 * Who runs an event: its main organizer (events.organizer_id) or a co-organizer
 * (a row in event_organizers). Server only; every check goes through here.
 *
 * A co-organizer's access ends ORGANIZER_GRACE_DAYS after the event.
 *
 * Any error from event_organizers reads as "not a co-organizer", which fails
 * closed and keeps main organizers working before migration 164 has run.
 */
import { ORGANIZER_GRACE_DAYS } from "@/lib/dashboard-access";
import { logger } from "@/lib/logger";
import type { createServiceClient } from "@/utils/supabase";

type Db = ReturnType<typeof createServiceClient>;

/** False once the grace period is over, and for an end date that cannot be read. */
function stillOpen(row: { events?: unknown }): boolean {
  const end = (row.events as { end_date?: string } | null | undefined)?.end_date;
  return Date.parse(end ?? "") + ORGANIZER_GRACE_DAYS * 86_400_000 >= Date.now();
}

/** Ids of the events this person was added to and can still run. */
export async function coEventIds(db: Db, profileId: string | null | undefined): Promise<string[]> {
  if (!profileId) return [];
  try {
    const { data, error } = await db.from("event_organizers").select("event_id, events(end_date)").eq("profile_id", profileId);
    if (error) {
      logger.warn("[event-organizers] lookup failed", { code: error.code });
      return [];
    }
    return (data ?? []).filter(stillOpen).map((row) => row.event_id as string);
  } catch {
    return [];
  }
}

export async function isCoOrganizer(db: Db, eventId: string, profileId: string | null | undefined): Promise<boolean> {
  if (!profileId) return false;
  try {
    const { data, error } = await db
      .from("event_organizers")
      .select("event_id, events(end_date)")
      .eq("event_id", eventId)
      .eq("profile_id", profileId)
      .maybeSingle();
    return !error && data != null && stillOpen(data);
  } catch {
    return false;
  }
}

/** Does this person run this event, as main organizer or co-organizer? */
export async function runsEvent(
  db: Db,
  profileId: string | null | undefined,
  event: { id: string; organizer_id: string | null | undefined },
): Promise<boolean> {
  if (!profileId) return false;
  return event.organizer_id === profileId || isCoOrganizer(db, event.id, profileId);
}

/** Narrows an `events` query to the ones a person runs. `coIds` comes from coEventIds(). */
export function onlyRunBy<Q>(query: Q, profileId: string, coIds: readonly string[]): Q {
  // shortcut: typed loosely because a structural bound makes tsc recurse forever on Supabase builders.
  const q = query as unknown as { eq(column: string, value: string): Q; or(filters: string): Q };
  return coIds.length
    ? q.or(`organizer_id.eq.${profileId},id.in.(${coIds.join(",")})`)
    : q.eq("organizer_id", profileId);
}

/**
 * The event dates organizer access is computed from. `own` is read only for the
 * organizer role. Null when the person's own events cannot be read.
 */
export async function organizerTimelines(db: Db, profileId: string | null | undefined, role: string | null | undefined) {
  let own: { created_at: string; end_date: string }[] = [];
  if (role === "organizer") {
    const { data, error } = await db.from("events").select("created_at, end_date").eq("organizer_id", profileId ?? "none");
    if (error) return null;
    own = data ?? [];
  }
  const ids = role === "maintainer" ? [] : await coEventIds(db, profileId);
  if (!ids.length) return { own, co: [] };
  const { data } = await db.from("events").select("created_at, end_date").in("id", ids);
  return { own, co: (data ?? []) as { created_at: string; end_date: string }[] };
}
