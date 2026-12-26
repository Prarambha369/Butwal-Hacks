"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { User } from "@auth0/nextjs-auth0/types";
import { APP_CREDENTIALS, appUrl } from "@/lib/app-origin";
import { SIGNED_IN_HINT } from "@/lib/cookie-domain";

type MemberProfile = { full_name?: string | null; avatar_url?: string | null };

/** The signed-in user, with the profile name and photo that lib/auth0.ts adds. */
export type SessionUser = User & { member?: MemberProfile };

type AuthState = { user: SessionUser | null | undefined; isLoading: boolean };
type AuthUser = AuthState & {
  /** Shows a name or photo that was just saved, without asking the server again. */
  setMemberProfile: (changes: MemberProfile) => void;
};

const AuthUserContext = createContext<AuthUser>({ user: undefined, isLoading: true, setMemberProfile: () => {} });

/** Same route the Auth0 SDK's `useUser` reads. */
const PROFILE_ROUTE = process.env.NEXT_PUBLIC_PROFILE_ROUTE || "/auth/profile";

/** Retries after a failed probe (not a signed-out answer), then give up. */
export const PROFILE_RETRY_DELAYS_MS = [2000, 4000];

/**
 * How long one probe may take before it counts as failed. The probe goes to
 * the app origin, which can hang (a paused deployment, a cold start, a bad
 * network); without a cap a browser can sit on it for tens of seconds.
 */
export const PROFILE_TIMEOUT_MS = 3000;

type Probe = { kind: "user"; user: SessionUser } | { kind: "signed-out" } | { kind: "failed" };

/**
 * On butwalhacks.com hosts the app sets SIGNED_IN_HINT next to the session, so
 * without it there is nothing to ask about. Elsewhere (localhost, previews)
 * always ask.
 */
function hasNoSession(): boolean {
  const { hostname } = window.location;
  if (hostname !== "butwalhacks.com" && !hostname.endsWith(".butwalhacks.com")) return false;
  return !document.cookie.split("; ").includes(`${SIGNED_IN_HINT}=1`);
}

async function probeProfile(): Promise<Probe> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PROFILE_TIMEOUT_MS);
  try {
    const res = await fetch(appUrl(PROFILE_ROUTE), {
      credentials: APP_CREDENTIALS,
      signal: controller.signal,
    });
    // 401 (and 204 on newer SDKs) is the route's answer for "no session".
    if (res.status === 401 || res.status === 204) return { kind: "signed-out" };
    if (!res.ok) return { kind: "failed" };
    return { kind: "user", user: (await res.json()) as SessionUser };
  } catch {
    // Network error, timeout, or a body that is not JSON: we do not know yet.
    return { kind: "failed" };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * AuthUserProvider — reads the session profile once per page load (not at all
 * for a visitor with no signed-in hint) and shares the result. Mount once in the root layout; every component below reads via
 * `useAuthUser()` instead of calling `useUser()` itself (N call sites used to
 * mean N parallel `/auth/profile` requests).
 *
 * A plain fetch rather than the SDK's SWR-based `useUser`: for a signed-out
 * visitor the route answers 401, and SWR treated that as an error and retried
 * it on an exponential backoff for as long as the tab stayed open. Every retry
 * is a page-path request that counts toward the edge firewall's per-IP limit,
 * so an idle tab kept spending it.
 *
 * Only a 401/204 means signed out, and it is never asked again. A failed probe
 * (5xx, network, bad JSON, or slower than PROFILE_TIMEOUT_MS) settles the page
 * as signed out straight away, so nothing waits on a slow or unreachable app,
 * and is then retried in the background a fixed number of times
 * (PROFILE_RETRY_DELAYS_MS); a retry that finds a session swaps the signed-in
 * UI in. Signing in or out reloads the page.
 */
export function AuthUserProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ user: undefined, isLoading: true });

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const attempt = async (n: number) => {
      const probe = await probeProfile();
      if (cancelled) return;
      if (probe.kind === "user") return setState({ user: probe.user, isLoading: false });
      // Signed out, or we cannot tell yet: fall back to signed out now.
      setState((prev) => (prev.isLoading ? { user: null, isLoading: false } : prev));
      if (probe.kind === "signed-out" || n >= PROFILE_RETRY_DELAYS_MS.length) return;
      timer = setTimeout(() => void attempt(n + 1), PROFILE_RETRY_DELAYS_MS[n]);
    };
    if (hasNoSession()) setState({ user: null, isLoading: false });
    else void attempt(0);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, []);

  const setMemberProfile = useCallback((changes: MemberProfile) => {
    setState((prev) => (prev.user ? { ...prev, user: { ...prev.user, member: { ...prev.user.member, ...changes } } } : prev));
  }, []);

  return <AuthUserContext.Provider value={{ ...state, setMemberProfile }}>{children}</AuthUserContext.Provider>;
}

export function useAuthUser(): AuthUser {
  return useContext(AuthUserContext);
}

/** The name and photo to show for the signed-in person: their profile first, then the sign-in provider. */
export function memberIdentity(user: SessionUser): { name: string | undefined; picture: string | undefined } {
  return {
    name: user.member?.full_name || user.name,
    picture: user.member?.avatar_url || withoutLetterPicture(user.picture),
  };
}

/**
 * Auth0's default picture is a Gravatar address that redirects to a drawing of
 * two letters, on a host our content security policy blocks. Asking Gravatar
 * for a 404 instead keeps a real Gravatar and otherwise lets our own initials show.
 */
function withoutLetterPicture(picture: string | undefined): string | undefined {
  if (!picture?.startsWith("https://s.gravatar.com/")) return picture;
  const url = new URL(picture);
  url.searchParams.set("d", "404");
  return url.toString();
}
