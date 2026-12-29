"use client";

import { useState } from "react";

type State = "idle" | "sending" | "sent" | "already-verified" | "error";

/**
 * Resends the Auth0 verification email from the signed-in account. Posts to
 * the existing rate-limited endpoint, which checks the session itself.
 */
export function ResendVerificationButton() {
  const [state, setState] = useState<State>("idle");

  async function resend() {
    setState("sending");
    try {
      const res = await fetch("/api/auth/resend-verification", { method: "POST" });
      if (!res.ok) {
        setState("error");
        return;
      }
      const data: unknown = await res.json().catch(() => null);
      const alreadyVerified =
        data !== null &&
        typeof data === "object" &&
        (data as { alreadyVerified?: unknown }).alreadyVerified === true;
      setState(alreadyVerified ? "already-verified" : "sent");
    } catch {
      setState("error");
    }
  }

  return (
    <div className="space-y-2">
      {state === "already-verified" ? (
        <a
          href="/auth/login?returnTo=/dashboard"
          className="inline-flex items-center justify-center rounded-full bg-bh-red-action px-6 py-3 text-sm font-bold text-white hover:bg-deep-red transition-colors"
        >
          Sign in again
        </a>
      ) : (
        <button
          type="button"
          onClick={resend}
          disabled={state === "sending" || state === "sent"}
          className="inline-flex items-center justify-center rounded-full bg-bh-red-action px-6 py-3 text-sm font-bold text-white hover:bg-deep-red transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {state === "sending"
            ? "Sending…"
            : state === "sent"
              ? "Verification email sent"
              : "Resend verification email"}
        </button>
      )}
      {state === "already-verified" && (
        <p className="text-xs text-secondary" role="status">
          Your email is already verified. Sign in again to open your profile.
        </p>
      )}
      {state === "error" && (
        <p className="text-xs text-primary-red" role="alert">
          We could not send the email just now. Please try again in a minute.
        </p>
      )}
    </div>
  );
}
