import { Auth0Client } from "@auth0/nextjs-auth0/server";
import type { SessionData } from "@auth0/nextjs-auth0/types";
import { NextResponse, type NextRequest } from "next/server";
import { isSuspended } from "@/lib/suspension";
import { logger } from "@/lib/logger";
import { createServiceClient } from "@/utils/supabase";
import { sharedCookieDomain } from "@/lib/cookie-domain";

export const auth0 = new Auth0Client({
  domain: process.env.AUTH0_DOMAIN!,
  clientId: process.env.AUTH0_CLIENT_ID!,
  clientSecret: process.env.AUTH0_CLIENT_SECRET!,
  secret: process.env.AUTH0_SECRET!,
  // SDK v4 renamed AUTH0_BASE_URL to APP_BASE_URL; accept both so the
  // official quickstart env block works unchanged.
  appBaseUrl: process.env.APP_BASE_URL ?? process.env.AUTH0_BASE_URL,
  session: {
    cookie: {
      domain: sharedCookieDomain(),
    },
  },
});

// Suspended members are refused here, so pages, server actions, API routes and
// the proxy all see them as signed out.
const readSession = auth0.getSession.bind(auth0) as (request?: NextRequest) => Promise<SessionData | null>;
auth0.getSession = (async (request?: NextRequest) => {
  const session = await readSession(request);
  return session?.user?.sub && (await isSuspended(session.user.sub)) ? null : session;
}) as typeof auth0.getSession;

/**
 * Adds the member's own profile name and photo to the /auth/profile answer, so
 * the site header can show them without a second request. Only called for a 200,
 * which the SDK gives only for a valid session, and only reads that session's
 * own row. The header waits on this answer, so a slow database is given up on
 * and the answer goes out as it was.
 */
async function addMemberProfile(response: NextResponse): Promise<NextResponse> {
  try {
    const user = await response.clone().json();
    const { data, error } = await createServiceClient()
      .from("profiles")
      .select("full_name, avatar_url")
      .eq("auth0_user_id", user.sub)
      .abortSignal(AbortSignal.timeout(1500))
      .maybeSingle();
    if (error) throw error;
    return data ? NextResponse.json({ ...user, member: data }, { headers: response.headers }) : response;
  } catch (error) {
    logger.warn("[auth0] Could not add the profile name and photo", { error: String(error) });
    return response;
  }
}

// Without this a suspended member would loop between a guarded page and sign-in.
const handleAuthRoute = auth0.middleware.bind(auth0);
auth0.middleware = (async (request: NextRequest) => {
  const { pathname } = new URL(request.url);
  if (pathname === "/auth/login") {
    const session = await readSession(request);
    if (session?.user?.sub && (await isSuspended(session.user.sub))) {
      return new NextResponse(
        '<!doctype html><html lang="en"><meta charset="utf-8"><title>Account suspended</title>' +
          "<h1>Account suspended</h1><p>This account is suspended, or was merged into another one. " +
          'Sign out and use your main sign-in, or contact the maintainers.</p><p><a href="/auth/logout">Sign out</a></p>',
        { status: 403, headers: { "content-type": "text/html; charset=utf-8" } },
      );
    }
  }
  const response = await handleAuthRoute(request);
  return pathname === "/auth/profile" && response.status === 200 ? addMemberProfile(response) : response;
}) as typeof auth0.middleware;
