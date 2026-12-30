import { NextResponse } from 'next/server';
import { createServiceClient } from '@/utils/supabase';
import { auth0 } from '@/lib/auth0';
import { z } from 'zod';
import { sanitizeUuid } from '@/lib/validation';
import { logger } from '@/lib/logger';
import { withRateLimit } from '@/lib/rate-limiter';
import { accessSubjectFor, isMaintainer } from '@/lib/dashboard-access';
import { runsEvent } from '@/lib/event-organizers';

const uuid = z.string().transform(v => sanitizeUuid(v) ?? '').refine(Boolean);

// The QR code holds the registration id. People without their code read out their
// BH-ID, which only means something together with the event.
const checkinSchema = z.union([
  z.object({ registration_id: uuid, event_id: uuid.optional(), attended: z.boolean().optional() }),
  z.object({
    bh_id: z.string().trim().toUpperCase().regex(/^BH-\d{2}-\d{3,}$/),
    event_id: uuid,
    attended: z.boolean().optional(),
  }),
]);

export const POST = withRateLimit(async (request: Request) => {
  try {
    const session = await auth0.getSession();
    if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const supabase = createServiceClient();
    const raw = await request.json();
    const parsed = checkinSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Scan the QR code, or type a BH-ID like BH-26-012.' }, { status: 400 });
    }
    const { event_id, attended } = parsed.data;
    const byBhId = 'bh_id' in parsed.data;

    // Security check: Verify caller profile and authorization (organizer or maintainer)
    const { data: caller } = await supabase
      .from('profiles')
      .select('id, role')
      .eq('auth0_user_id', session.user.sub)
      .single();

    if (!caller) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const registrations = supabase
      .from('event_registrations')
      .select('id, event_id, attended, check_in_at, profiles!inner(full_name), events!inner(organizer_id)');
    const { data: reg } = await ('bh_id' in parsed.data
      ? registrations.eq('event_id', parsed.data.event_id).eq('profiles.bh_id', parsed.data.bh_id)
      : registrations.eq('id', parsed.data.registration_id)
    ).single();

    const notFound = byBhId ? 'Nobody with this BH-ID is registered for this event.' : 'Registration not found';
    if (!reg) return NextResponse.json({ error: notFound }, { status: 404 });

    const eventOrganizerId = (reg.events as unknown as { organizer_id: string } | null)?.organizer_id;
    const isOrganizer = await runsEvent(supabase, caller.id, { id: reg.event_id, organizer_id: eventOrganizerId });
    // The shared predicate, not `role === 'maintainer'`: maintainer is the role
    // AND a verified @butwalhacks.com address, so the inline check let any
    // profile carrying the role mark attendance on every event.
    const isMaintainerCaller = isMaintainer(accessSubjectFor(session.user, caller));

    if (!isOrganizer && !isMaintainerCaller) {
      // BH-IDs are public, so "Forbidden" here would tell anyone who is registered.
      return byBhId
        ? NextResponse.json({ error: notFound }, { status: 404 })
        : NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (event_id && reg.event_id !== event_id) {
      return NextResponse.json({ error: 'This code is for a different event.' }, { status: 409 });
    }

    const nextAttended = attended ?? !reg.attended;

    // `checked_in` / `check_in_at` were added by migration 036 but never
    // written, so the attendance history was a single boolean with no time
    // on it. Record both, and clear the timestamp when a check-in is undone.
    // A repeated "attended: true" keeps the original check-in time rather than
    // moving it to the moment of the retry.
    const existingCheckIn = (reg as { check_in_at?: string | null }).check_in_at ?? null;
    const checkInAt = !nextAttended
      ? null
      : reg.attended && existingCheckIn
        ? existingCheckIn
        : new Date().toISOString();

    const { error } = await supabase
      .from('event_registrations')
      .update({
        attended: nextAttended,
        checked_in: nextAttended,
        check_in_at: checkInAt,
      })
      .eq('id', reg.id);

    if (error) throw error;
    const name = (reg.profiles as unknown as { full_name: string | null } | null)?.full_name ?? null;
    return NextResponse.json({ success: true, attended: nextAttended, name });
  } catch (err) {
    logger.error('[api/events/checkin]', err);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}, "checkin", async () => (await auth0.getSession())?.user.sub);
