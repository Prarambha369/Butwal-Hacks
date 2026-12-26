import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/utils/supabase';
import { withRateLimit } from '@/lib/rate-limiter';

export const GET = withRateLimit(async (
  request: NextRequest,
  { params }: { params: Promise<{ bhId: string }> }
) => {
  const { bhId } = await params;
  const supabase = createServiceClient();

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('full_name, bh_id, role')
    .eq('bh_id', bhId)
    .eq('is_listed', true)
    .single();

  if (error || !profile) {
    return NextResponse.json(
      { verified: false, message: 'No public profile with this BH-ID' },
      { status: 404 }
    );
  }

  return NextResponse.json({
    verified: true,
    profile: {
      name: profile.full_name,
      id: profile.bh_id,
      role: profile.role,
    },
  }, {
    // Not cached: a profile switched to private must stop answering at once.
    headers: { "Cache-Control": "no-store" },
  });
}, "frequent")
