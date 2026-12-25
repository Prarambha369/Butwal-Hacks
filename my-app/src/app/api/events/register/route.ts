import { NextResponse } from 'next/server';
import { createServiceClient } from '@/utils/supabase';
import { auth0 } from '@/lib/auth0';
import { z } from 'zod';
import { sanitizeUuid } from '@/lib/validation';
import { logger } from '@/lib/logger';
import { withRateLimit } from '@/lib/rate-limiter';
import { corsPreflight, withCors } from '@/lib/cors';
import { withSentrySpan } from '@/lib/sentry-span';
import { POLICY_VERSION } from '@/lib/policy-registry';

/**
 * Registration consent.
 *
 * The three acceptances are required: without them the registration is not
 * complete and no row is written. The marketing opt-in is optional and
 * defaults to off — consent is refused, not assumed.
 *
 * The exact wording shown to the person is in `policies/REGISTRATION_NOTICES.md`.
 */
const consentSchema = z.object({
  code_of_conduct: z.boolean().refine((v) => v === true, {
    message: 'You must accept the Code of Conduct',
  }),
  rules: z.boolean().refine((v) => v === true, {
    message: 'You must accept the Hackathon Rules',
  }),
  privacy: z.boolean().refine((v) => v === true, {
    message: 'You must accept the Privacy Policy',
  }),
  marketing: z.boolean().optional().default(false),
});

const registerSchema = z
  .object({
    event_id: z.string().transform((v) => sanitizeUuid(v) ?? ''),
    consent: consentSchema,
  })
  .refine((d) => d.event_id.length > 0, { message: 'Invalid event ID' });

const statusQuerySchema = z
  .string()
  .transform((v) => sanitizeUuid(v) ?? '')
  .refine((v) => v.length > 0, { message: 'Invalid event ID' });

/**
 * GET /api/events/register?event_id=<uuid> → { registered: boolean }
 *
 * The caller's own registration state, so the public event page (which stays
 * statically cached and never reads the session itself) can show
 * "Registered ✓" instead of offering a second registration. Read-only, scoped
 * to the session's profile: it can only ever answer for the person asking.
 */
// Counted per account: a class registering together shares one address.
const bySignedInAccount = async () => (await auth0.getSession())?.user.sub;

// Called cross-origin by the static marketing site (lib/cors.ts).
export const OPTIONS = corsPreflight;

export const GET = withCors(withRateLimit(async (request: Request) => {
  try {
    const session = await auth0.getSession();
    if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const parsed = statusQuerySchema.safeParse(new URL(request.url).searchParams.get('event_id') ?? '');
    if (!parsed.success) return NextResponse.json({ error: 'Invalid request' }, { status: 400 });

    // Authorization is the session check above; the query is pinned to the
    // session's own profile, so the service-role read cannot reach anyone else.
    const supabase = createServiceClient();
    const { data: profile } = await supabase
      .from('profiles')
      .select('id')
      .eq('auth0_user_id', session.user.sub)
      .maybeSingle();

    let registered = false;
    if (profile) {
      const { data: row, error } = await supabase
        .from('event_registrations')
        .select('id')
        .eq('event_id', parsed.data)
        .eq('profile_id', profile.id)
        .maybeSingle();
      if (error) throw error;
      registered = row !== null;
    }

    return NextResponse.json(
      { registered },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (err) {
    logger.error('[api/events/register GET]', err);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}, "frequent", bySignedInAccount));

export const POST = withCors(withSentrySpan("POST /api/events/register", withRateLimit(async (request: Request) => {
  try {
    const session = await auth0.getSession();
    if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    // Parse the body before it reaches the database. Nothing unvalidated is
    // used in a query, and a body that is missing its consent never gets as
    // far as a write.
    const raw = await request.json();
    const parsed = registerSchema.safeParse(raw);
    if (!parsed.success) {
      // A bad event id is an invalid request. A missing consent gets its own
      // message: the person needs to know which box is missing, not that
      // "the request was invalid".
      const hasEventIssue = parsed.error.issues.some((issue) => issue.path[0] === 'event_id');
      if (!hasEventIssue && parsed.error.issues.some((issue) => issue.path[0] === 'consent')) {
        return NextResponse.json(
          {
            error:
              'You must accept the Code of Conduct, the Hackathon Rules, and the Privacy Policy to register.',
          },
          { status: 400 },
        );
      }
      return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
    }
    const { event_id, consent } = parsed.data;

    const supabase = createServiceClient();
    const userId = session.user.sub;

    // ponytail: Look up profile UUID to satisfy profile_id FK (UUID, not auth0_user_id string)
    const { data: profile } = await supabase
      .from('profiles')
      .select('id')
      .eq('auth0_user_id', userId)
      .single();
    if (!profile) return NextResponse.json({ error: 'Profile not found — finish onboarding' }, { status: 400 });

    // Idempotency: check for duplicate submission
    const idempotencyKey = request.headers.get('idempotency-key');
    if (idempotencyKey) {
      const { data: existing } = await supabase
        .from('idempotency_keys')
        .select('key')
        .eq('key', idempotencyKey)
        .maybeSingle();
      if (existing) {
        return NextResponse.json({ success: true, message: 'Already processed' });
      }
    }

    const { data: event, error: eventError } = await supabase
      .from('events')
      .select('is_published, end_date')
      .eq('id', event_id)
      .maybeSingle();
    if (eventError) throw eventError;
    if (!event?.is_published) return NextResponse.json({ error: 'Event not found' }, { status: 404 });
    if (Date.parse(event.end_date) < Date.now()) {
      return NextResponse.json({ error: 'Registration for this event has closed' }, { status: 410 });
    }

    const now = new Date().toISOString();

    const { error } = await supabase
      .from('event_registrations')
      .insert({
        event_id,
        profile_id: profile.id,
        code_of_conduct_accepted_at: now,
        rules_accepted_at: now,
        privacy_accepted_at: now,
        policy_version: POLICY_VERSION,
        marketing_opt_in: consent.marketing,
      });

    if (error) {
      // 23505: the unique (event_id, profile_id) constraint fired — this
      // person is already registered. That is a conflict, not a server error.
      if (error.code === '23505') {
        return NextResponse.json(
          { error: "You're already registered for this event" },
          { status: 409 },
        );
      }
      throw error;
    }

    // Record idempotency key after successful insert
    if (idempotencyKey) {
      await supabase.from('idempotency_keys').insert({ key: idempotencyKey });
    }

    logger.info('Event registration completed', {
      event_id,
      auth0_user_id: userId,
      policy_version: POLICY_VERSION,
      marketing_opt_in: consent.marketing,
    });

    return NextResponse.json({ success: true }, { status: 201 });
  } catch (err) {
    logger.error('Event registration failed', {
      error: err instanceof Error ? err.message : String(err),
    });
    logger.error('[api/events/register]', err);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}, "user_action", bySignedInAccount)));
