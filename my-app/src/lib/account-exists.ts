import { auth0 } from "@/lib/auth0";
import { createServiceClient } from "@/utils/supabase";

export type AccountExistsReason = "verify-prepared-profile" | "other-sign-in-method";

export interface AccountExistsContext {
  reason: AccountExistsReason;
  email: string | null;
}

/**
 * Decide what /account-exists should tell the visitor.
 *
 * A prepared (identity-less) profile on the same email cannot be claimed until
 * the address is verified (migration 149). That path used to land on the
 * "different sign-in method" explanation, which is wrong and offered no way
 * forward. Detect the prepared row so the page can ask the person to verify
 * their email and then sign in again to claim it.
 */
export async function getAccountExistsContext(): Promise<AccountExistsContext> {
  const session = await auth0.getSession().catch(() => null);
  const rawEmail = session?.user?.email;
  const email =
    typeof rawEmail === "string" && rawEmail.includes("@") ? rawEmail.trim().toLowerCase() : null;
  if (!email || session?.user?.email_verified === true) {
    return { reason: "other-sign-in-method", email };
  }

  try {
    const db = createServiceClient();
    const { data } = await db
      .from("profiles")
      .select("id")
      .is("auth0_user_id", null)
      .eq("email", email)
      .maybeSingle();
    if (data) return { reason: "verify-prepared-profile", email };
  } catch {
    // Fall through to the generic explanation; the page must still render.
  }

  return { reason: "other-sign-in-method", email };
}
