"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Play, X } from "lucide-react";
import {
  PROMO_CONTEXT_LINE,
  PROMO_DELAY_MS,
  PROMO_EVENT_PATH,
  PROMO_EXPIRES_AT,
  PROMO_GUIDE_VIDEO_URL,
  PROMO_REGISTER_URL,
  PROMO_STORAGE_KEY,
  shouldShowPromo,
  type PromoStorage,
} from "@/lib/promo-popup";

const COOKIE_CONSENT_KEY = "bh:cookie-consent";
/** setTimeout overflows past ~24.8 days; skip the expiry timer beyond that. */
const MAX_TIMEOUT_MS = 2_147_483_647;

function readStorage(): Storage | null {
  try {
    const s = window.localStorage;
    // Probe a write too: storage can be readable but full or read-only, and
    // a card whose dismissal can't be saved would come back on every page.
    const probe = `${PROMO_STORAGE_KEY}:probe`;
    s.setItem(probe, "1");
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

function cookieAnswered(storage: PromoStorage): boolean {
  try {
    return storage.getItem(COOKIE_CONSENT_KEY) !== null;
  } catch {
    return false;
  }
}

/**
 * Non-blocking promo card for CyberUtsav Lumbini registration.
 * Phones: a compact sheet above the bottom nav, never over the page on load.
 * Desktop: a small card in the bottom-left corner. Shown once per visitor,
 * after a delay, and only once the cookie banner has been answered so the
 * two never stack.
 */
export default function PromoPopup() {
  const pathname = usePathname() ?? "/";
  const [visible, setVisible] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const storage = readStorage();
    const eligible = () =>
      shouldShowPromo({
        pathname,
        hostname: window.location.hostname,
        userAgent: navigator.userAgent,
        now: new Date(),
        storage,
      });
    if (!storage || !eligible()) {
      setVisible(false);
      return;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const wait = () => {
      timer = setTimeout(() => {
        if (!eligible()) return;
        if (cookieAnswered(storage)) setVisible(true);
        else wait();
      }, PROMO_DELAY_MS);
    };
    wait();
    return () => clearTimeout(timer);
  }, [pathname]);

  const close = useCallback((reason: "dismissed" | "clicked") => {
    try {
      window.localStorage.setItem(PROMO_STORAGE_KEY, reason);
    } catch {
      // Storage gone: hiding for this page view is the best we can do.
    }
    const hadFocus = cardRef.current?.contains(document.activeElement);
    setVisible(false);
    if (hadFocus) document.getElementById("app-content")?.focus();
  }, []);

  // Hide an open card the moment the promo expires, and close it on Esc even
  // when focus is still on the page (the card doesn't take focus), unless
  // another dialog owns the keypress.
  useEffect(() => {
    if (!visible) return;
    const remaining = PROMO_EXPIRES_AT.getTime() - Date.now();
    const expiry =
      remaining <= MAX_TIMEOUT_MS ? setTimeout(() => setVisible(false), Math.max(0, remaining)) : undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const active = document.activeElement;
      const inOtherDialog = active?.closest('[role="dialog"], [aria-modal="true"]');
      if (inOtherDialog && !cardRef.current?.contains(active)) return;
      close("dismissed");
    };
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(expiry);
      document.removeEventListener("keydown", onKey);
    };
  }, [visible, close]);

  if (!visible) return null;

  return (
    <div
      ref={cardRef}
      role="dialog"
      aria-labelledby="bh-promo-title"
      aria-describedby="bh-promo-desc"
      className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-[60] md:inset-x-auto md:bottom-6 md:left-6 md:w-[22rem] motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-4 motion-safe:duration-300"
    >
      <div className="relative rounded-xl border border-border bg-surface p-4 shadow-xl">
        <button
          type="button"
          onClick={() => close("dismissed")}
          className="absolute right-1 top-1 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-hover hover:text-primary"
          aria-label="Close CyberUtsav Lumbini announcement"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <p className="pr-10 text-[11px] font-bold uppercase tracking-wide text-primary-red">CyberUtsav 3.0</p>
        <p id="bh-promo-title" className="mt-0.5 pr-10 text-sm font-bold text-primary">
          Registration is open for CyberUtsav Lumbini
        </p>
        <p id="bh-promo-desc" className="mt-1 text-xs leading-relaxed text-muted-foreground">
          {PROMO_CONTEXT_LINE}.{" "}
          <Link
            href={PROMO_EVENT_PATH}
            onClick={() => close("clicked")}
            className="font-medium text-primary-red hover:underline"
          >
            Event details
          </Link>
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          <a
            href={PROMO_REGISTER_URL}
            target="_blank"
            rel="noopener"
            onClick={() => close("clicked")}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-full bg-bh-red-action px-4 text-xs font-bold text-white transition-colors hover:bg-deep-red"
          >
            Register now
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
          <a
            href={PROMO_GUIDE_VIDEO_URL}
            target="_blank"
            rel="noopener"
            onClick={() => close("clicked")}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-full border border-border px-4 text-xs font-medium text-primary transition-colors hover:bg-surface-hover"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            Watch the guide video
            <span className="sr-only">(opens Instagram in a new tab)</span>
          </a>
        </div>
      </div>
    </div>
  );
}
