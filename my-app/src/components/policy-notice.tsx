"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const linkClass = "font-semibold underline underline-offset-2";

/** Policy update notice. The date it stops at is in lib/policy-notice.ts. */
export default function PolicyNotice() {
  // The widget is a small card framed inside other people's sites.
  if (usePathname()?.startsWith("/widget")) return null;
  return (
    <div
      role="region"
      aria-label="Policy update"
      className="border-b border-border bg-surface text-primary [.policy-notice-over_&]:hidden"
    >
      <p className="mx-auto max-w-6xl px-4 py-2 text-center text-sm leading-relaxed">
        Accounts are open again. We have updated our{" "}
        <Link href="/policies/privacy" prefetch={false} className={linkClass}>Privacy Policy</Link>,{" "}
        <Link href="/legal/terms" prefetch={false} className={linkClass}>Terms</Link> and{" "}
        <Link href="/cookie-policy" prefetch={false} className={linkClass}>Cookie Notice</Link>.
      </p>
    </div>
  );
}
