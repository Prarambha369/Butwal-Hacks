import { NextResponse } from "next/server";
import { auth0 } from "@/lib/auth0";
import { logger } from "@/lib/logger";
import { withRateLimit } from "@/lib/rate-limiter";
import { exchangeCode, GoogleApiError, revokeToken } from "@/lib/google-calendar/client";
import { GOOGLE_SCOPES } from "@/lib/google-calendar/config";
import { consumeOAuthState } from "@/lib/google-calendar/oauth-state";
import { getConnection, upsertConnection } from "@/lib/google-calendar/tokens";
import { syncUserCalendar } from "@/lib/google-calendar/sync";
import { linkResultRedirect, appBaseUrl } from "@/lib/auth0-link-state";
import { PROFILE_SETTINGS_PATH } from "@/lib/routes";

/**
 * GET /api/calendar/google/callback
 *
 * Google's redirect target. Exchanges the code, stores the tokens encrypted,
 * then runs a first sync so the user sees their events immediately.
 *
 * The state cookie -- not the query string -- decides which user the tokens
 * belong to, so a leaked or replayed callback cannot attach someone else's
 * calendar to the wrong account.
 *
 * The state cookie alone is not enough. It identifies the account that STARTED
 * consent, and Google can take a user back to this URL minutes later. If the
 * session changed in between -- signed out, or signed in as someone else in
 * another tab -- the grant would be filed under the previous account while the
 * browser now belongs to a different one. So the state is also required to
 * match the live session.
 */
export const GET = withRateLimit(async (request: Request) => {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const errorParam = searchParams.get("error");

  const fail = (message: string) =>
    NextResponse.redirect(linkResultRedirect("error", message));

  if (errorParam) {
    logger.warn("[gcal] User declined consent", { error: errorParam });
    return fail("Google Calendar was not connected.");
  }

  const parsed = await consumeOAuthState(state);
  if (!parsed.ok) {
    logger.warn("[gcal] OAuth state rejected", { reason: parsed.reason });
    return fail("That connection request expired. Please try again.");
  }

  if (!code) {
    return fail("Google did not return an authorization code.");
  }

  // The state names the account that began consent; the session names the
  // account holding this browser now. A mismatch means they are not the same
  // person any more, so filing the grant under the state account would hand
  // one user's calendar to another.
  const session = await auth0.getSession();
  if (!session?.user?.sub) {
    logger.warn("[gcal] Callback arrived with no session");
    return fail("Your session expired. Please sign in and try again.");
  }
  if (session.user.sub !== parsed.auth0UserId) {
    logger.warn("[gcal] Callback session does not match the OAuth state", {
      state_user: parsed.auth0UserId,
    });
    return fail("You signed in as a different account while connecting. Please try again.");
  }

  try {
    const tokens = await exchangeCode(code);

    // Keep a token only if it can do exactly what we asked for.
    const granted = (tokens.scope ?? "").split(" ").filter(Boolean);
    const extra = granted.filter((scope) => !GOOGLE_SCOPES.includes(scope));
    if (extra.length > 0) {
      logger.error("[gcal] Google granted more than we asked for", { extra });
      try {
        await revokeToken(tokens.access_token);
      } catch (err) {
        // Nothing is stored either way, so the person gets the same answer.
        logger.error("[gcal] Could not revoke the token", err);
      }
      return fail("Google gave us more access than we asked for, so we did not connect. Please try again.");
    }
    if (!GOOGLE_SCOPES.every((scope) => granted.includes(scope))) {
      logger.warn("[gcal] Calendar permission was not granted");
      return fail("Google Calendar was not connected.");
    }

    if (!tokens.refresh_token) {
      // Should not happen with access_type=offline + prompt=consent, but if it
      // does we must not overwrite the stored refresh token with nothing.
      const existing = await getConnection(parsed.auth0UserId);
      if (!existing?.tokens?.refreshToken) {
        logger.error("[gcal] No refresh token returned and none stored");
        return fail("Google did not grant offline access. Please try again.");
      }

      // false means the encrypt RPC or the upsert itself failed. Reporting
      // success here would show "connected" with nothing stored.
      const refreshed = await upsertConnection({
        auth0UserId: parsed.auth0UserId,
        refreshToken: existing.tokens.refreshToken,
        accessToken: tokens.access_token,
        expiresAt: Date.now() + tokens.expires_in * 1000,
        scopes: tokens.scope ?? null,
        googleEmail: existing.googleEmail,
      });
      if (!refreshed) {
        logger.error("[gcal] Failed to persist refreshed tokens", {
          userId: parsed.auth0UserId,
        });
        return fail("Failed to save your Google Calendar connection.");
      }
    } else {
      const stored = await upsertConnection({
        auth0UserId: parsed.auth0UserId,
        refreshToken: tokens.refresh_token,
        accessToken: tokens.access_token,
        expiresAt: Date.now() + tokens.expires_in * 1000,
        scopes: tokens.scope ?? null,
        googleEmail: null,
      });
      if (!stored) {
        logger.error("[gcal] Failed to persist new connection", {
          userId: parsed.auth0UserId,
        });
        return fail("Failed to save your Google Calendar connection.");
      }
    }

    // First sync inline so the calendar is populated on arrival.
    // It logs and records its own errors; the connection is stored by now either way.
    const outcome = await syncUserCalendar(parsed.auth0UserId).catch(() => null);
    if (!outcome) {
      return fail('Google Calendar is connected, but the events could not be added yet. Press "Sync now" to try again.');
    }
    logger.info("[gcal] Initial sync complete", {
      userId: parsed.auth0UserId,
      counts: outcome.counts,
      ok: outcome.ok,
    });

    const url = new URL(PROFILE_SETTINGS_PATH, appBaseUrl());
    url.searchParams.set("gcal", "connected");
    url.searchParams.set("gcal_counts", JSON.stringify(outcome.counts));
    return NextResponse.redirect(url);
  } catch (err) {
    if (err instanceof GoogleApiError) {
      logger.error("[gcal] Token exchange failed", {
        status: err.status,
        body: err.body.slice(0, 200),
      });
    } else {
      logger.error("[gcal] Callback failed:", err);
    }
    return fail("Failed to connect Google Calendar. Please try again.");
  }
}, "sensitive");
