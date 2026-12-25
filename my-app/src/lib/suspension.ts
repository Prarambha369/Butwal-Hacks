import { createServiceClient } from "@/utils/supabase";
import { logger } from "@/lib/logger";

const TTL_MS = 30_000;

// One query per server instance per TTL, however many requests it serves.
// shortcut: PostgREST returns at most 1000 rows, page this before there are that many suspensions.
let suspended = new Set<string>();
let fetchedAt = -Infinity;
let pending: Promise<void> | null = null;

/**
 * A failed read keeps the last list that loaded. An instance that has never
 * loaded one lets members in: a database fault must not sign everybody out,
 * and role and ownership checks still run their own queries.
 */
async function refresh(): Promise<void> {
  try {
    const { data, error } = await createServiceClient()
      .from("profiles")
      .select("auth0_user_id")
      .eq("is_suspended", true)
      .abortSignal(AbortSignal.timeout(3000));
    if (error) throw error;
    suspended = new Set((data ?? []).map((row) => row.auth0_user_id as string));
  } catch (error) {
    logger.error("[suspension] Could not read suspended members", error);
  }
  fetchedAt = Date.now();
}

export async function isSuspended(auth0Sub: string): Promise<boolean> {
  if (Date.now() - fetchedAt >= TTL_MS) {
    await (pending ??= refresh().finally(() => {
      pending = null;
    }));
  }
  return suspended.has(auth0Sub);
}

/** Re-read on the next check, so a change made on this instance applies at once. */
export function forgetSuspensions(): void {
  fetchedAt = -Infinity;
}
