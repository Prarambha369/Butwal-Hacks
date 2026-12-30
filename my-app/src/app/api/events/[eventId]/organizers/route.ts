/** Add or remove co-organizers. Main organizer or verified maintainer only. */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth0 } from "@/lib/auth0";
import { accessSubjectFor, canManageEvent } from "@/lib/dashboard-access";
import { logger } from "@/lib/logger";
import { withRateLimit } from "@/lib/rate-limiter";
import { createServiceClient } from "@/utils/supabase";

type Context = { params: Promise<{ eventId: string }> };
type Db = ReturnType<typeof createServiceClient>;

const addSchema = z.object({
  identifier: z
    .string()
    .trim()
    .max(254)
    .pipe(
      z.union([
        z.string().regex(/^BH-\d{2}-\d{3,}$/i).transform((v) => ({ column: "bh_id", value: v.toUpperCase() })),
        z.email().transform((v) => ({ column: "email", value: v.toLowerCase() })),
      ]),
    ),
});
const removeSchema = z.object({ profile_id: z.uuid() });

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** The caller and event, or the response that refuses them. */
async function authorize({ params }: Context) {
  const session = await auth0.getSession();
  if (!session?.user) return { refused: fail("Unauthorized", 401) };
  const { eventId } = await params;
  const db = createServiceClient();
  const [{ data: caller }, { data: event }] = await Promise.all([
    db.from("profiles").select("id, role").eq("auth0_user_id", session.user.sub).maybeSingle(),
    db.from("events").select("organizer_id").eq("id", eventId).maybeSingle(),
  ]);
  if (
    !caller ||
    !event ||
    !canManageEvent(accessSubjectFor(session.user, caller), event.organizer_id === caller.id)
  ) {
    return { refused: fail("Only the main organizer can change organizers.", 403) };
  }
  return { db, eventId, callerId: caller.id as string, mainId: event.organizer_id as string };
}

async function audit(db: Db, actorId: string, action: string, eventId: string, profileId: string) {
  const { error } = await db.from("audit_logs").insert({
    actor_id: actorId,
    action,
    target_type: "event",
    target_id: eventId,
    metadata: { profile_id: profileId },
  });
  if (error) logger.warn("[event-organizers] audit log failed", { code: error.code });
}

export const POST = withRateLimit(async (request: NextRequest, context: Context) => {
  const access = await authorize(context);
  if (access.refused) return access.refused;
  const { db, eventId, callerId, mainId } = access;

  const parsed = addSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("Type a BH-ID like BH-26-012 or an email address.", 400);

  const { column, value } = parsed.data.identifier;
  const { data: matches, error: lookupError } = await db
    .from("profiles")
    .select("id")
    .eq(column, value)
    .eq("is_claimed", true)
    .not("is_suspended", "is", true)
    .limit(2);
  if (lookupError) return fail("Could not add them. Please try again.", 500);
  // Unknown, unclaimed and banned all read the same, so nothing else leaks.
  if (matches?.length !== 1) return fail("No account found. Ask them to sign up first.", 404);

  const profileId = matches[0].id as string;
  if (profileId === mainId) return fail("They are already the main organizer.", 409);

  const { error } = await db
    .from("event_organizers")
    .insert({ event_id: eventId, profile_id: profileId, added_by: callerId });
  if (error?.code === "23505") return fail("They are already an organizer.", 409);
  if (error) {
    logger.error("[event-organizers] add failed", error);
    return fail("Could not add them. Please try again.", 500);
  }
  await audit(db, callerId, "event.organizer_added", eventId, profileId);
  return NextResponse.json({ success: true }, { status: 201 });
}, "sensitive");

export const DELETE = withRateLimit(async (request: NextRequest, context: Context) => {
  const access = await authorize(context);
  if (access.refused) return access.refused;
  const { db, eventId, callerId } = access;

  const parsed = removeSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("Invalid request", 400);

  const { data, error } = await db
    .from("event_organizers")
    .delete()
    .eq("event_id", eventId)
    .eq("profile_id", parsed.data.profile_id)
    .select("profile_id");
  if (error) {
    logger.error("[event-organizers] remove failed", error);
    return fail("Could not remove them. Please try again.", 500);
  }
  if (!data?.length) return fail("They are not an organizer of this event.", 404);
  await audit(db, callerId, "event.organizer_removed", eventId, parsed.data.profile_id);
  return NextResponse.json({ success: true });
});
