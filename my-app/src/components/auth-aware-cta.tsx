"use client";

import { useAuthUser } from "@/components/auth-user-provider";
import Link from "next/link";
import { LogIn, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface AuthAwareCtaProps {
  /** The href the user navigates to when signed in */
  actionHref: string;
  /** Label shown on the action button when user is authenticated */
  actionLabel: string;
  /** Label shown to signed-out users. Defaults to "Sign in to Continue". */
  signedOutLabel?: string;
  /** Optional return path after sign-in redirect */
  returnTo?: string;
  /** Variant style */
  variant?: "primary" | "secondary";
  /** Extra class names */
  className?: string;
  /** Called on click when signed in (if provided, overrides actionHref) */
  onAction?: () => void;
}

export default function AuthAwareCta({
  actionHref,
  actionLabel,
  signedOutLabel = "Sign in to Continue",
  returnTo = "/",
  variant = "primary",
  className,
  onAction,
}: AuthAwareCtaProps) {
  const { user } = useAuthUser();

  const baseClasses =
    "inline-flex items-center gap-2 rounded-full px-8 py-3 text-sm font-bold transition-all active:scale-95 min-h-[44px]";

  const variantClasses =
    variant === "primary"
      ? "bg-bh-red-action text-white hover:bg-deep-red shadow-[0_0_20px_var(--glow-bh-red)]"
      : "bg-surface border border-border text-primary hover:bg-surface-hover";

  const signedIn = !!user;
  const classes = cn(baseClasses, variantClasses, className);

  // Both labels share one grid cell; only the current one is visible. The box
  // is therefore the same size signed out and signed in, so the swap after
  // the session probe moves nothing. (A loading shell with its own markup
  // measured 0.1168 CLS on production once, and a fixed-width placeholder
  // still left 0.0566.)
  //
  // There is no loading state. The signed-out link is real, clickable markup
  // in the static HTML: the probe goes to the app origin, which can be slow
  // or paused, and waiting on it kept this button invisible for seconds.
  // AuthUserProvider caps the probe at 3 s and falls back to signed out.
  const content = (
    <span className="grid items-center justify-items-center">
      <span
        className={cn(
          "col-start-1 row-start-1 inline-flex items-center gap-2",
          signedIn && "invisible"
        )}
        aria-hidden={signedIn || undefined}
      >
        <LogIn className="h-4 w-4" />
        {signedOutLabel}
      </span>
      <span
        className={cn(
          "col-start-1 row-start-1 inline-flex items-center gap-2",
          !signedIn && "invisible"
        )}
        aria-hidden={!signedIn || undefined}
      >
        {actionLabel}
        <ArrowRight className="h-4 w-4" />
      </span>
    </span>
  );

  if (!signedIn) {
    return (
      <Link
        prefetch={false}
        href={`/sign-in?returnTo=${encodeURIComponent(returnTo)}`}
        className={classes}
      >
        {content}
      </Link>
    );
  }

  if (onAction) {
    return (
      <button onClick={onAction} className={classes}>
        {content}
      </button>
    );
  }

  return (
    <Link prefetch={false} href={actionHref} className={classes}>
      {content}
    </Link>
  );
}
