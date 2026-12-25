import { Auth0Client } from "@auth0/nextjs-auth0/server";
import type { SessionData } from "@auth0/nextjs-auth0/types";
import { NextResponse, type NextRequest } from "next/server";
import { isSuspended } from "@/lib/suspension";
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

// Without this a suspended member would loop between a guarded page and sign-in.
const handleAuthRoute = auth0.middleware.bind(auth0);
auth0.middleware = (async (request: NextRequest) => {
  if (new URL(request.url).pathname === "/auth/login") {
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
  return handleAuthRoute(request);
}) as typeof auth0.middleware;
