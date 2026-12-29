import { auth0 } from "@/lib/auth0";
import { matchEmail } from "@/lib/gmail";
import { createServiceClient } from "@/utils/supabase";

export type AccountExistsReason =
  | "verify-prepared-profile"
  | "ambiguous-prepared-profile"
  | "other-sign-in-method";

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
    const prepared = db.from("profiles").select("email").is("auth0_user_id", null);
    const rows = /@(gmail|googlemail)\.com$/.test(email)
      ? ((await prepared.ilike("email", "%@g%mail.com")).data ?? [])
      : [(await prepared.eq("email", email).maybeSingle()).data].filter((row) => row !== null);
    const matches = matchEmail(email, rows as { email?: string | null }[], (row) => row.email ?? email).length;
    if (matches === 1) return { reason: "verify-prepared-profile", email };
    // Verifying would claim neither row, so do not promise it.
    if (matches > 1) return { reason: "ambiguous-prepared-profile", email };
  } catch {
    // Fall through to the generic explanation; the page must still render.
  }

  return { reason: "other-sign-in-method", email };
}
