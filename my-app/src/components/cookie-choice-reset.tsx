"use client";

import { useState } from "react";
import { COOKIE_CONSENT_KEY } from "@/components/cookie-consent-banner";

/**
 * Lets a visitor withdraw or change their analytics choice. It forgets the
 * stored decision, deletes PostHog's own cookie and storage (`ph_*`), and
 * reloads: PostHog only initialises after consent, so after the reload it is
 * not running and the banner asks again. Withdrawing consent must be as easy
 * as giving it.
 */
export default function CookieChoiceReset() {
  const [done, setDone] = useState(false);

  const reset = () => {
    try {
      localStorage.removeItem(COOKIE_CONSENT_KEY);
      for (const store of [localStorage, sessionStorage]) {
        Object.keys(store)
          .filter((key) => key.startsWith("ph_") || key.startsWith("__ph"))
          .forEach((key) => store.removeItem(key));
      }
    } catch {
      // Storage blocked: nothing was stored, so there is nothing to forget.
    }
    // PostHog's cookie may be scoped to this host or to the parent domain.
    const domains = ["", `; domain=${window.location.hostname.replace(/^www\./, ".")}`];
    document.cookie
      .split(";")
      .map((c) => c.split("=")[0].trim())
      .filter((name) => name.startsWith("ph_"))
      .forEach((name) => {
        for (const domain of domains) {
          document.cookie = `${name}=; Max-Age=0; path=/${domain}`;
        }
      });
    setDone(true);
    window.location.reload();
  };

  return (
    <div className="mt-3 flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={reset}
        className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-border px-5 py-2 text-xs font-bold text-primary hover:bg-surface-hover transition-colors"
      >
        Change cookie choice
      </button>
      <span role="status" className="text-xs text-secondary">
        {done ? "Your choice was cleared. The cookie banner will ask again." : ""}
      </span>
    </div>
  );
}
