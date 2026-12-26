"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Ballu } from "@/components/mascot/ballu";

export const COOKIE_CONSENT_KEY = "bh:cookie-consent";
const CONSENT_KEY = COOKIE_CONSENT_KEY;
const CONSENT_GRANTED = "granted";
const CONSENT_DENIED = "denied";

/**
 * Check whether the user has granted cookie consent.
 * Can be called from anywhere to gate analytics initialization.
 */
export function hasCookieConsent(): boolean {
  if (typeof window === "undefined") return false;
  const stored = localStorage.getItem(CONSENT_KEY);
  return stored === CONSENT_GRANTED;
}

/**
 * CookieConsentBanner — GDPR-compliant consent banner.
 *
 * Shows at the bottom of the page until the user accepts or denies.
 * Once accepted, PostHog (and other analytics) may initialize.
 * Stores preference in localStorage so it only shows once per decision.
 *
 * Usage: render once at the layout level, outside any provider that
 * depends on cookie consent.
 */
export default function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem(CONSENT_KEY);
    if (stored === CONSENT_GRANTED || stored === CONSENT_DENIED) {
      setDismissed(true);
      return;
    }
    // Slight delay so banner slides in after page paint
    const timer = setTimeout(() => setVisible(true), 800);
    return () => clearTimeout(timer);
  }, []);

  const handleAccept = useCallback(() => {
    localStorage.setItem(CONSENT_KEY, CONSENT_GRANTED);
    setVisible(false);
    setDismissed(true);
    // Dispatch event so PostHog provider can initialize
    window.dispatchEvent(new CustomEvent("bh:consent-granted"));
  }, []);

  const handleDeny = useCallback(() => {
    localStorage.setItem(CONSENT_KEY, CONSENT_DENIED);
    setVisible(false);
    setDismissed(true);
  }, []);

  if (dismissed || !visible) return null;

  return (
    <div
      // The chat button moves up while this is on the page (assistant-panel.tsx).
      id="cookie-bar"
      role="dialog"
      aria-label="Cookie consent"
      className="fixed inset-x-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-[100] border-t border-border bg-surface px-4 py-2.5 shadow-xl md:left-4 md:right-24 md:bottom-4 md:rounded-xl md:border"
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-2 md:flex-row md:items-center md:gap-4">
        <Ballu emotion="cookies" size={32} className="hidden md:inline-flex" />
        <p className="flex-1 text-xs leading-relaxed text-muted-foreground">
          <strong className="font-bold text-primary">This site uses cookies</strong>.{" "}
          {/* Short line on phones so the banner stays a strip, not a wall */}
          <span className="md:hidden">Essentials always run. Analytics need your okay.</span>
          <span className="hidden md:inline">
            We use essential and analytics cookies to improve your experience. Analytics (PostHog) only activate with
            your consent.
          </span>{" "}
          <Link href="/cookie-policy" prefetch={false} className="font-medium text-primary-red underline underline-offset-2">
            Cookie notice
          </Link>
        </p>
        {/* Same button twice on purpose: saying no is as easy as saying yes. */}
        <div className="flex gap-2">
          <button onClick={handleAccept} className="bh-btn-secondary flex-1 whitespace-nowrap text-sm">
            Accept All
          </button>
          <button onClick={handleDeny} className="bh-btn-secondary flex-1 whitespace-nowrap text-sm">
            Deny
          </button>
        </div>
      </div>
    </div>
  );
}
