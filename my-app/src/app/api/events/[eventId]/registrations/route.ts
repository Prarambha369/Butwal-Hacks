import { NextResponse } from 'next/server';
import { createServiceClient } from '@/utils/supabase';
import { auth0 } from '@/lib/auth0';
import { accessSubjectFor, isMaintainer } from "@/lib/dashboard-access";
import { withRateLimit } from '@/lib/rate-limiter';
import { logger } from '@/lib/logger';
import { runsEvent } from "@/lib/event-organizers";

export const GET = withRateLimit(async (
  request: Request,
  { params }: { params: Promise<{ eventId: string }> }
) => {
  try {
    const { eventId } = await params;
    if (!eventId) return NextResponse.json({ error: 'Event ID required' }, { status: 400 });

    const session = await auth0.getSession();
    if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const supabase = createServiceClient();

    // Security check: Verify caller profile and authorization (organizer or maintainer)
    const { data: caller } = await supabase
      .from('profiles')
      .select('id, role')
      .eq('auth0_user_id', session.user.sub)
      .single();

    if (!caller) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { data: event, error: eventError } = await supabase
      .from('events')
      .select('organizer_id')
      .eq('id', eventId)
      .single();

    if (eventError || !event) {
      return NextResponse.json({ error: 'Event not found' }, { status: 404 });
    }

    const isOrganizer = await runsEvent(supabase, caller.id, { id: eventId, organizer_id: event.organizer_id });
    const maintainer = isMaintainer(accessSubjectFor(session.user, caller));

    if (!isOrganizer && !maintainer) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const u = new URL(request.url);
    const limit = Math.min(200, Math.max(1, parseInt(u.searchParams.get("limit") ?? "", 10) || 50));
    const offset = Math.max(0, parseInt(u.searchParams.get("offset") ?? "", 10) || 0);

    // ponytail: Fetch registrations with profile data via Supabase join
    const { data: registrations } = await supabase
      .from('event_registrations')
      .select(`
        id,
        attended,
        profiles!inner(id, full_name, bh_id, avatar_url, email)
      `)
      .eq('event_id', eventId)
      .range(offset, offset + limit - 1);

    return NextResponse.json({
      registrations: registrations || [],
      pagination: { limit, offset, hasMore: (registrations?.length ?? 0) >= limit },
    }, {
      headers: { "Cache-Control": "private, max-age=30" },
    });
  } catch (err) {
    logger.error('[api/events/:eventId/registrations]', err);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}, "frequent")
