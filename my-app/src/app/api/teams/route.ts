import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { createServiceClient } from '@/utils/supabase';
import { auth0 } from '@/lib/auth0';
import { z } from 'zod';
import { hasEnded } from '@/lib/event-status';
import { hasTeamForEvent } from '@/lib/event-team';
import { isRegistered } from '@/lib/team-membership';
import { sanitizeString, sanitizeUuid } from '@/lib/validation';
import { logger } from '@/lib/logger';
import { withRateLimit } from '@/lib/rate-limiter';

const createTeamSchema = z.object({
  name: z.string().min(1).transform(v => sanitizeString(v, 100)),
  event_id: z.string().transform(v => sanitizeUuid(v) ?? '').refine(Boolean),
});

export const POST = withRateLimit(async (request: Request) => {
  try {
    const session = await auth0.getSession();
    if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const supabase = createServiceClient();
    const userId = session.user.sub;

    // ponytail: Look up profile UUID for profile_id FK
    const { data: profile } = await supabase
      .from('profiles')
      .select('id')
      .eq('auth0_user_id', userId)
      .single();
    if (!profile) return NextResponse.json({ error: 'Profile not found' }, { status: 400 });

    const raw = await request.json();
    const parsed = createTeamSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Give your team a name and choose an event.' }, { status: 400 });
    }
    const { name, event_id } = parsed.data;

    if (!(await isRegistered(supabase, event_id, profile.id))) {
      return NextResponse.json({ error: 'Register for this event first, then create your team.' }, { status: 403 });
    }
    const { data: event } = await supabase
      .from('events')
      .select('is_published, end_date')
      .eq('id', event_id)
      .maybeSingle();
    if (!event?.is_published || hasEnded(event)) {
      return NextResponse.json({ error: 'This event is not open for new teams.' }, { status: 410 });
    }
    if (await hasTeamForEvent(supabase, event_id, profile.id)) {
      return NextResponse.json({ error: 'You are already on a team for this event.' }, { status: 409 });
    }

    const { data: team, error } = await supabase
      .from('teams')
      .insert({ name, event_id })
      .select()
      .single();

    if (error) throw error;

    const { error: memberError } = await supabase
      .from('team_members')
      .insert({ team_id: team.id, profile_id: profile.id, is_captain: true });

    if (memberError) {
      await supabase.from('teams').delete().eq('id', team.id); // no team without a captain
      throw memberError;
    }

    revalidatePath('/teams');
    logger.info('Team created', { team_id: team.id, event_id, auth0_user_id: userId });

    return NextResponse.json({ success: true, team }, { status: 201 });
  } catch (err) {
    logger.error('Team creation failed', {
      error: err instanceof Error ? err.message : String(err),
    });
    logger.error('[api/teams]', err);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}, "user_action", async () => (await auth0.getSession())?.user.sub) // Per account: a room shares one address.