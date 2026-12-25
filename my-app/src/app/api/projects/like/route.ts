import { NextResponse, type NextRequest } from 'next/server';
import { auth0 } from '@/lib/auth0';
import { z } from 'zod';
import { sanitizeUuid } from '@/lib/validation';
import { logger } from '@/lib/logger';
import { withRateLimit } from '@/lib/rate-limiter';
import { corsPreflight, withCors } from '@/lib/cors';
import { toggleProjectLike } from '@/lib/actions/projects';
import { createServiceClient } from '@/utils/supabase';

const likeSchema = z.object({
  project_id: z.string().transform(v => sanitizeUuid(v) ?? ''),
}).refine(d => d.project_id.length > 0, { message: 'Invalid project ID' });

/**
 * POST /api/projects/like — toggle the signed-in member's like on a project.
 *
 * Called by components/projects/like-button.tsx, cross-origin from the static
 * marketing site (lib/cors.ts). It used to call a `toggle_project_like` RPC
 * that no migration defines; it now runs the same toggle as the server action.
 */
export const OPTIONS = corsPreflight;

/** GET /api/projects/like?project_id= — has the signed-in member liked it? */
export const GET = withCors(async (request: NextRequest) => {
  const session = await auth0.getSession();
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const projectId = sanitizeUuid(new URL(request.url).searchParams.get('project_id') ?? '');
  if (!projectId) return NextResponse.json({ error: 'Invalid project ID' }, { status: 400 });
  const db = createServiceClient();
  const { data: profile } = await db
    .from('profiles').select('id').eq('auth0_user_id', session.user.sub).maybeSingle();
  if (!profile) return NextResponse.json({ liked: false });
  const { data } = await db
    .from('project_likes').select('id').eq('project_id', projectId).eq('profile_id', profile.id).maybeSingle();
  return NextResponse.json({ liked: !!data });
});

export const POST = withCors(withRateLimit(async (request: NextRequest) => {
  try {
    const session = await auth0.getSession();
    if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const raw: unknown = await request.json().catch(() => null);
    const parsed = likeSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
    }
    // toggleProjectLike resolves the profile from the same session.
    await toggleProjectLike(parsed.data.project_id);
    return NextResponse.json({ success: true });
  } catch (err) {
    logger.error('[api/projects/like]', err);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}, "frequent"));
