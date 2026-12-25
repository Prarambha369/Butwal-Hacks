/**
 * Browser side of the `report` Edge Function (supabase/functions/report).
 * Used by all three sites, so it needs no session, no app server and, for the
 * calendar build (no environment), no configuration.
 */
const PRODUCTION_SUPABASE_URL = "https://ieagwnhsgjtbqlwptgei.supabase.co";
const FAILED = "We couldn't send your report. Please try again, or email contact@butwalhacks.com.";

export function reportEndpoint(): string {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL || PRODUCTION_SUPABASE_URL}/functions/v1/report`;
}

export async function sendReport(
  fields: { kind: "report" | "crash"; message: string; email?: string; website?: string; digest?: string },
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const res = await fetch(reportEndpoint(), {
      method: "POST",
      keepalive: true,
      signal: AbortSignal.timeout(30_000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...fields,
        // No query string or hash: they can carry tokens.
        page: window.location.origin + window.location.pathname,
        screen: `${window.innerWidth}x${window.innerHeight}`,
        userAgent: navigator.userAgent,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    return res.ok && data.ok ? { ok: true } : { ok: false, error: data.error || FAILED };
  } catch {
    return { ok: false, error: FAILED };
  }
}

const reported = new Set<string>();

/** Sends a crash once per error per visit. */
export function reportCrash(error: Error & { digest?: string }): void {
  const key = error.digest || error.message;
  if (reported.has(key)) return;
  reported.add(key);
  void sendReport({ kind: "crash", message: `${error.name}: ${error.message}`.slice(0, 1000), digest: error.digest });
}
