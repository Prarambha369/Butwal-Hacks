import Link from "next/link";
import type { Metadata } from "next";
import { getAccountExistsContext } from "@/lib/account-exists";
import { ResendVerificationButton } from "@/components/auth/resend-verification-button";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "You already have an account",
  robots: { index: false, follow: false },
};

// Reached from the dashboard bootstrap when this login's email already
// belongs to a profile created with a different sign-in method (e.g. Google
// first, GitHub now). Creating a second profile is the duplicate-account bug,
// so the member is pointed at linking instead.
//
// An unverified signup on a prepared (identity-less) profile lands here too,
// because migration 149 refuses to claim that row until the address is
// verified. That is not a different sign-in method, so it gets its own copy
// and a way to resend the verification email.
export default async function AccountExistsPage() {
  const { reason, email } = await getAccountExistsContext();

  if (reason === "verify-prepared-profile") {
    return (
      <main className="min-h-dvh bg-background pt-28 pb-20 px-6">
        <div className="bh-card mx-auto max-w-lg p-8 md:p-10 text-center space-y-6">
          <div className="space-y-3">
            <h1 className="text-2xl font-bold text-primary">Verify your email to claim your account</h1>
            <p className="text-muted-foreground">
              This email is on a Butwal Hacks profile we prepared for you, with your team and
              project already set up. To keep it safe, we only attach it after you confirm this
              address belongs to you.
            </p>
          </div>
          <ol className="space-y-2 text-left text-sm text-secondary list-decimal pl-5">
            <li>
              Open the verification email we sent
              {email ? (
                <>
                  {" "}to <span className="font-semibold text-primary">{email}</span>
                </>
              ) : null}{" "}
              and click the link.
            </li>
            <li>Then sign in again with the same email address.</li>
            <li>
              Your profile, team, project and certificate will be there, ready to use.
            </li>
          </ol>
          <div className="flex flex-col sm:flex-row gap-3 justify-center items-center">
            <ResendVerificationButton />
            <Link
              href="/support"
              className="inline-flex items-center justify-center rounded-full border border-border bg-surface px-6 py-3 text-sm font-bold text-primary hover:bg-surface-hover transition-colors"
            >
              Get help
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (reason === "ambiguous-prepared-profile") {
    return (
      <main className="min-h-dvh bg-background pt-28 pb-20 px-6">
        <div className="bh-card mx-auto max-w-lg p-8 md:p-10 text-center space-y-6">
          <div className="space-y-3">
            <h1 className="text-2xl font-bold text-primary">We need to check which profile is yours</h1>
            <p className="text-muted-foreground">
              More than one prepared profile is on an address like {email}, so we cannot attach
              one automatically. Write to us and we will connect the right one.
            </p>
          </div>
          <Link
            href="/support"
            className="inline-flex items-center justify-center rounded-full bg-bh-red-action px-6 py-3 text-sm font-bold text-white hover:bg-deep-red transition-colors"
          >
            Get help
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-background pt-28 pb-20 px-6">
      <div className="bh-card mx-auto max-w-lg p-8 md:p-10 text-center space-y-6">
        <div className="space-y-3">
          <h1 className="text-2xl font-bold text-primary">You already have an account</h1>
          <p className="text-muted-foreground">
            This email is already on a Butwal Hacks profile that you created with a different
            sign-in method. We didn&apos;t make a second account, so your events, teams and badges
            stay in one place.
          </p>
        </div>
        <ol className="space-y-2 text-left text-sm text-secondary list-decimal pl-5">
          <li>Sign out, then sign in the way you did the first time.</li>
          <li>
            Open <span className="font-semibold text-primary">Dashboard → Connections</span> and link
            this sign-in method, so either one works from now on.
          </li>
        </ol>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <a
            href="/auth/logout"
            className="inline-flex items-center justify-center rounded-full bg-bh-red-action px-6 py-3 text-sm font-bold text-white hover:bg-deep-red transition-colors"
          >
            Sign out and switch
          </a>
          <Link
            href="/support"
            className="inline-flex items-center justify-center rounded-full border border-border bg-surface px-6 py-3 text-sm font-bold text-primary hover:bg-surface-hover transition-colors"
          >
            Get help
          </Link>
        </div>
      </div>
    </main>
  );
}
