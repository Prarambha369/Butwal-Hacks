"use client";

import { useSearchParams } from "next/navigation";
import type { DeniedReason } from "@/lib/dashboard-access";

const MESSAGES: Record<DeniedReason, string> = {
  organizer: "You can't open the organizer dashboard: your account does not have organizer access.",
  "organizer-ended": "Your organizer access has ended. It closes 7 days after your last event.",
  maintainer:
    "You can't open that dashboard: maintainer access needs a verified @butwalhacks.com email address.",
};

/** Says why a visit to a dashboard was refused and landed here instead. */
export function DeniedNotice() {
  const reason = useSearchParams()?.get("denied");
  const message = reason && Object.hasOwn(MESSAGES, reason) ? MESSAGES[reason as DeniedReason] : null;
  return message ? (
    <p role="alert" className="mb-6 rounded-lg border border-border bg-surface px-4 py-3 text-sm text-primary">
      {message}
    </p>
  ) : null;
}
