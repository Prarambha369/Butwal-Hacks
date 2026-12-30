"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth0 } from "@/lib/auth0";
import { SITE_URL } from "@/lib/constants";
import { accessSubjectFor, canManageEvent } from "@/lib/dashboard-access";
import { notifyEventCreated } from "@/lib/discord";
import { parseEventTimes } from "@/lib/event-status";
import { logger } from "@/lib/logger";
import { sanitizeString } from "@/lib/validation";
import { createServiceClient } from "@/utils/supabase";
import { isCoOrganizer } from "@/lib/event-organizers";

type Result = { success: true } | { success: false; error: string };

const REFUSED = { success: false as const, error: "Only this event's organizer can do that." };
const FAILED = { success: false as const, error: "Could not save that. Please try again." };

/** The event, when the signed-in caller may change it. The id comes from the browser, so every action starts here. */
async function eventToManage(eventId: string, coOrganizers = true) {
  const session = await auth0.getSession();
  if (!session?.user) return null;
  const db = createServiceClient();
  const [{ data: profile }, { data: event }] = await Promise.all([
    db.from("profiles").select("id, role").eq("auth0_user_id", session.user.sub).maybeSingle(),
    db.from("events").select("id, organizer_id, title, slug, start_date, is_published").eq("id", eventId).maybeSingle(),
  ]);
  if (!profile || !event) return null;
  const main = event.organizer_id === profile.id;
  if (
    !canManageEvent(accessSubjectFor(session.user, profile), main) &&
    !(coOrganizers && !main && (await isCoOrganizer(db, event.id, profile.id)))
  ) return null;
  return { db, event };
}

/** The organizer's screens and the cached public pages. */
function refreshEventPages(event: { id: string; slug: string }) {
  revalidatePath("/dashboard/organizer/events");
  revalidatePath(`/dashboard/organizer/events/${event.id}`);
  revalidatePath("/events");
  revalidatePath(`/events/${event.slug}`);
}

const detailsSchema = z.object({
  title: z.string().transform((v) => sanitizeString(v, 200)).refine(Boolean),
  description: z.string().transform((v) => sanitizeString(v, 2000)),
  start_date: z.string(),
  end_date: z.string(),
  location: z.string().transform((v) => sanitizeString(v, 200) || null),
});

export async function updateEvent(eventId: string, input: z.input<typeof detailsSchema>): Promise<Result> {
  const managed = await eventToManage(eventId);
  if (!managed) return REFUSED;
  const parsed = detailsSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "Give the event a title." };
  const times = parseEventTimes(parsed.data.start_date, parsed.data.end_date);
  if (!times.ok) return { success: false, error: times.error };

  const { error } = await managed.db
    .from("events")
    .update({ ...parsed.data, ...times.value })
    .eq("id", managed.event.id);
  if (error) {
    logger.error("[events] update failed", error);
    return FAILED;
  }
  refreshEventPages(managed.event);
  return { success: true };
}

export async function setEventPublished(eventId: string, published: boolean): Promise<Result> {
  const managed = await eventToManage(eventId);
  if (!managed) return REFUSED;
  const { db, event } = managed;
  const publish = published === true;
  // Counted before it opens, so a quick first registration cannot hide it from Discord.
  // Someone registered already means it was public before, and Discord has heard.
  const announce =
    publish &&
    !event.is_published &&
    Date.parse(event.start_date) > Date.now() &&
    (await registrationsOf(db, event.id)).count === 0;

  const { error } = await db.from("events").update({ is_published: publish }).eq("id", event.id);
  if (error) {
    logger.error("[events] publish change failed", error);
    return FAILED;
  }

  if (announce) {
    void notifyEventCreated({
      title: event.title,
      startDate: event.start_date,
      eventUrl: `${SITE_URL}/events`,
    });
  }
  refreshEventPages(event);
  return { success: true };
}

export async function deleteEvent(eventId: string): Promise<Result> {
  // Co-organizers cannot delete.
  const managed = await eventToManage(eventId, false);
  if (!managed) return REFUSED;
  const { db, event } = managed;

  // Certificates go with the event in the database, and people hold links to them.
  const [registrations, certificates] = await Promise.all([
    registrationsOf(db, event.id),
    db.from("certificates").select("id", { count: "exact", head: true }).eq("event_id", event.id),
  ]);
  if (registrations.error || certificates.error) return FAILED;
  if (registrations.count) {
    return { success: false, error: "People have registered for this event, so it cannot be deleted. Unpublish it instead." };
  }
  if (certificates.count) {
    return { success: false, error: "This event has certificates, so it cannot be deleted. Unpublish it instead." };
  }

  const { error } = await db.from("events").delete().eq("id", event.id);
  // 23503: a registration, team, photo, badge or project still points at it.
  if (error?.code === "23503") {
    return { success: false, error: "This event still has people, teams, photos or projects, so it cannot be deleted. Unpublish it instead." };
  }
  if (error) {
    logger.error("[events] delete failed", error);
    return FAILED;
  }
  refreshEventPages(event);
  return { success: true };
}

function registrationsOf(db: ReturnType<typeof createServiceClient>, eventId: string) {
  return db.from("event_registrations").select("id", { count: "exact", head: true }).eq("event_id", eventId);
}
