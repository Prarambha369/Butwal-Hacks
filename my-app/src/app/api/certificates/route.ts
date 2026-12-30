import { NextResponse } from 'next/server';
import { createServiceClient } from '@/utils/supabase';
import { auth0 } from '@/lib/auth0';
import { withRateLimit } from '@/lib/rate-limiter';


export const GET = withRateLimit(async (request: Request) => {
  try {
    const session = await auth0.getSession();
    if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const supabase = createServiceClient();
    const userId = session.user.sub;
    const u = new URL(request.url);
    const limit = Math.min(200, Math.max(1, parseInt(u.searchParams.get("limit") ?? "", 10) || 50));
    const offset = Math.max(0, parseInt(u.searchParams.get("offset") ?? "", 10) || 0);

    // Resolve the caller's profile first and filter certificates by profile_id.
    // Certificates are issued from a roster, often before the person has signed
    // up. Those rows have a profile_id but no auth0_user_id, so filtering by
    // auth0_user_id hid every certificate issued before the profile was claimed.
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id, is_claimed')
      .eq('auth0_user_id', userId)
      .maybeSingle();

    if (profileError) throw profileError;

    if (profile?.is_claimed !== true) {
      return NextResponse.json({
        certificates: [],
        pagination: { limit, offset, hasMore: false },
      }, {
        headers: { "Cache-Control": "private, max-age=60" },
      });
    }

    // Explicit allowlist: never select("*") on the service-role client here,
    // because revocation_reason is maintainer-only.
    const { data, error } = await supabase
      .from('certificates')
      .select('id, profile_id, event_id, issue_date, status, auth0_user_id, certificate_number, award, team_name, design, created_at')
      .eq('profile_id', profile.id)
      .range(offset, offset + limit - 1);

    if (error) throw error;
    return NextResponse.json({
      certificates: data,
      pagination: { limit, offset, hasMore: (data?.length ?? 0) >= limit },
    }, {
      headers: { "Cache-Control": "private, max-age=60" },
    });
  } catch {
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}, "frequent")
