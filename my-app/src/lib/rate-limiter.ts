import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";
import { NextRequest, NextResponse } from "next/server";

/**
 * Rate limit tiers - each named tier gets its own sliding window.
 */
const TIERS = {
  public_form: { requests: 5, window: "60 s" },
  sensitive: { requests: 3, window: "60 s" },
  user_action: { requests: 5, window: "60 s" },
  frequent: { requests: 10, window: "60 s" },
  bulk: { requests: 30, window: "60 s" },
  // The door at an event: a few phones signed in as one organizer, scanning a queue.
  checkin: { requests: 120, window: "60 s" },
} as const;

type Tier = keyof typeof TIERS;

type KeyFor = () => Promise<string | undefined>;

type RateLimitResult = { allowed: boolean; remaining: number; reset: number };

/**
 * Creates a rate limiter for the specified tier when Redis is configured.
 *
 * @param tier - The rate-limit tier to configure.
 * @returns The configured rate limiter, or `null` when Redis is unavailable.
 */
function createLimiter(tier: Tier) {
  const redis = process.env.UPSTASH_REDIS_REST_URL ? Redis.fromEnv() : null;
  if (!redis) return null;
  const c = TIERS[tier];
  return new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(c.requests, c.window),
    // It would store a count per address (or account) with no end date. Nothing reads those,
    // and policies/PRIVACY_POLICY.md says how long an address is kept.
    analytics: false,
    prefix: `bh-rate-limit:${tier}`,
  });
}

const limiters = new Map<Tier, ReturnType<typeof createLimiter>>();

/**
 * Retrieves the cached rate limiter for a tier, creating it when necessary.
 *
 * @param tier - The rate-limit tier to retrieve.
 * @returns The tier's rate limiter, or `null` when rate limiting is unavailable.
 */
function getLimiter(tier: Tier) {
  if (!limiters.has(tier)) limiters.set(tier, createLimiter(tier));
  return limiters.get(tier) ?? null;
}

/**
 * Checks whether a request is within the configured rate limit for its tier.
 *
 * @param request - The request whose client IP is evaluated.
 * @param tier - The rate-limit tier to apply.
 * @param keyFor - Names who is counted instead of the client IP; the IP is used when it returns nothing.
 * @returns The request's allowance status, remaining requests, and reset time.
 */
async function checkRateLimit(request: Request, tier: Tier = "user_action", keyFor?: KeyFor): Promise<RateLimitResult> {
  const limiter = getLimiter(tier);
  // Fail open, but never silently.
  //
  // Rate limiting is defence in depth, not an authorization control: refusing
  // here would not stop an attacker who already holds valid credentials, it
  // would only deny service to every legitimate member for the duration of a
  // Redis incident. That trade is taken deliberately -- but it is logged at
  // error level, because "rate limiting silently off" is otherwise
  // indistinguishable from "rate limiting working and not triggered".
  //
  // The endpoints whose real gate is a shared secret (the webhooks) fail
  // closed on that secret independently, so a Redis outage does not turn them
  // into unauthenticated writers.
  if (!limiter) {
    console.error(
      `[rate-limit] tier=${tier} no limiter (UPSTASH_REDIS_REST_URL unset) - FAILING OPEN`,
    );
    return { allowed: true, remaining: 999, reset: 0 };
  }
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    request.headers.get("x-real-ip") ??
    request.headers.get("x-vercel-forwarded-for") ??
    "127.0.0.1";
  try {
    const { success, remaining, reset } = await limiter.limit((await keyFor?.()) || ip);
    return { allowed: success, remaining, reset };
  } catch {
    console.error(`[rate-limit] tier=${tier} Redis unreachable - FAILING OPEN`);
    return { allowed: true, remaining: 999, reset: 0 };
  }
}

/**
 * Creates a response indicating that the rate limit has been exceeded.
 *
 * @param reset - The timestamp when the rate limit resets
 * @returns A `429` response with retry timing headers
 */
function rateLimitResponse(reset: number): NextResponse {
  return NextResponse.json(
    { error: "Too many requests. Please try again later." },
    {
      status: 429,
      headers: {
        "Retry-After": String(Math.ceil((reset - Date.now()) / 1000)),
        "X-RateLimit-Reset": String(reset),
      },
    },
  );
}

/**
 * Wraps a Next.js route handler with tier-based rate limiting.
 *
 * @param handler - The route handler to protect.
 * @param tier - The rate-limit tier to apply.
 * @param keyFor - Counts requests per this key (for example the signed-in account) instead of per IP.
 * @returns A route handler that returns a rate-limit response when the request is denied, or delegates to `handler` when allowed.
 */
export function withRateLimit<
  T extends (request: NextRequest, ...rest: any[]) => Promise<NextResponse>,
>(handler: T, tier: Tier = "user_action", keyFor?: KeyFor): T {
  return (async (request: NextRequest, ...rest: any[]) => {
    const rl = await checkRateLimit(request, tier, keyFor);
    if (!rl.allowed) return rateLimitResponse(rl.reset);
    return handler(request, ...rest);
  }) as T;
}

