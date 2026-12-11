"use client"

import posthog from "posthog-js"
import { useEffect, useRef, Suspense, useState } from "react"
import { useAuthUser } from "@/components/auth-user-provider"
import { usePathname, useSearchParams } from "next/navigation"
import { COOKIE_CONSENT_KEY, hasCookieConsent } from "@/components/cookie-consent-banner"

/**
 * PostHogProvider — enhanced client-side PostHog integration.
 *
 * Features:
 * - Waits for cookie consent before initializing PostHog
 * - Identifies users when Auth0 session changes
 * - Captures page views on route changes
 * - Supports feature flags
 *
 * ponytail: single useEffect with cleanup, no complex state.
 */
export function PostHogProvider({ children }: { children: React.ReactNode }) {
  // ponytail: the tracker calls useSearchParams, which opts it into client
  // rendering. Wrapping {children} in that <Suspense fallback={null}> made
  // the entire app SSR to null — every page served an empty body to crawlers
  // and AI agents, with content only arriving via the RSC payload. Track in a
  // sibling instead so suspending never gates the page.
  return (
    <>
      <Suspense fallback={null}>
        <PostHogTracker />
      </Suspense>
      {children}
    </>
  )
}

function PostHogTracker() {
  const { user, isLoading } = useAuthUser()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  // Track consent state — re-check when consent-granted event fires
  const [consentGranted, setConsentGranted] = useState(false)
  // Track PostHog readiness — so auth effect reruns after init
  const [phReady, setPhReady] = useState(false)
  // Last route a page view was sent for, so a rerun of the effect for another
  // reason (the session check finishing) does not count the same view twice
  const lastPageview = useRef<string | null>(null)

  // Listen for cookie consent and check initial state
  useEffect(() => {
    // Check initial consent state (may already be stored)
    if (hasCookieConsent()) {
      setConsentGranted(true)
      return
    }

    // Listen for consent from the banner
    const handler = () => setConsentGranted(true)
    window.addEventListener("bh:consent-granted", handler)
    return () => window.removeEventListener("bh:consent-granted", handler)
  }, [])

  // Consent changed in another tab ("Change cookie choice" on /cookie-policy,
  // or the banner). Withdrawal must stop capture in every open tab, not only
  // the one that reloads; a grant elsewhere starts it here too.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== COOKIE_CONSENT_KEY && e.key !== null) return
      if (e.newValue === "granted") {
        setConsentGranted(true)
        return
      }
      setConsentGranted(false)
      if (posthog.__loaded) posthog.opt_out_capturing()
    }
    window.addEventListener("storage", onStorage)
    return () => window.removeEventListener("storage", onStorage)
  }, [])

  // Initialize PostHog once consent is granted
  useEffect(() => {
    if (!consentGranted) return

    const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN
    if (!token) {
      if (process.env.NODE_ENV === "development") {
        console.info("[PostHog] Skipping init — no token configured")
      }
      return
    }

    if (!posthog.__loaded) {
      posthog.init(token, {
        api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
        capture_pageview: false, // we handle page views manually with pathname changes
        // pageleave defaults to "if_capture_pageview", so it must be explicit
        // here or bounce rate and session duration lose their end events
        capture_pageleave: true,
        capture_performance: { web_vitals: true },
        defaults: "2026-05-30",
        loaded: (ph) => {
          setPhReady(true)
          if (process.env.NODE_ENV === "development") {
            ph.opt_out_capturing()
          } else if (ph.has_opted_out_capturing()) {
            // We only init after consent, so a stored opt-out is left over
            // from an earlier withdrawal; this consent supersedes it.
            ph.opt_in_capturing()
          }
        },
      })
    } else {
      if (process.env.NODE_ENV !== "development" && posthog.has_opted_out_capturing()) {
        posthog.opt_in_capturing()
      }
      setPhReady(true)
    }
  }, [consentGranted])

  // Identify user when Auth0 session changes + track signup funnel event
  useEffect(() => {
    if (isLoading || !posthog.__loaded) return

    if (user?.sub) {
      posthog.identify(user.sub, {
        email: user.email,
        name: user.name,
      })

      // ── Funnel: track first-ever login (user_signed_up) ────────
      // Uses localStorage to fire only once per browser, matching
      // the server-side Auth0 webhook that creates the profile.
      const seenKey = `bh-signed-up-${user.sub}`
      if (!localStorage.getItem(seenKey)) {
        localStorage.setItem(seenKey, "1")
        posthog.capture("user_signed_up", {
          auth0_id: user.sub,
          email: user.email,
        })
      }
    } else if (posthog.get_property("$user_state") === "identified") {
      // Signed out: drop the identified person. Never reset an anonymous
      // visitor, or every page load starts a new person and a new session.
      posthog.reset()
    }
  // ponytail: user.email and user.name are stable alongside user.sub
  // phReady added so identify runs after PostHog loads even if auth loaded first
  }, [user?.sub, isLoading, phReady])

  // Capture a page view once PostHog is ready, then on every route change.
  // phReady is a dependency on purpose: PostHog initializes in an effect after
  // this one has already run, so without it the landing page view was never
  // sent and only later client-side navigations were counted. $current_url is
  // left to PostHog, which records the full URL that web analytics expects.
  //
  // A visitor PostHog still remembers as signed in waits for the session
  // check, so the identify effect above can reset or re-identify them first
  // and the view is not filed under a person who has since signed out.
  // Anonymous visitors do not wait: the check can take seconds on a slow app.
  useEffect(() => {
    if (!phReady) return
    if (isLoading && posthog.get_property("$user_state") === "identified") return

    const search = searchParams?.toString() || null
    const key = `${pathname}?${search ?? ""}`
    if (lastPageview.current === key) return
    lastPageview.current = key

    posthog.capture("$pageview", { pathname, search })
  }, [pathname, searchParams, phReady, isLoading])

  return null
}
