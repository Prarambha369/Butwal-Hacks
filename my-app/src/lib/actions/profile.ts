"use server";

import { logger } from "@/lib/logger"
import { createServiceClient } from "@/utils/supabase";
import { revalidatePath } from "next/cache";
import { sanitizeString, normalizeSocialUrl, getBioContactError } from "@/lib/validation";
import { auth0 } from "@/lib/auth0";
import { getLinkedIdentities } from "@/lib/auth0-management";
import { verifyBannerUpload } from "@/lib/event-banner-verify";
import { PROFILE_SETTINGS_PATH } from "@/lib/routes";
import { z } from "zod";

/**
 * The only columns a member may set on their own row. z.object drops every
 * other key: a server action receives whatever the caller sends, so the
 * parameter type alone restricts nothing.
 */
const ProfileUpdateSchema = z.object({
  full_name: z.string().optional(),
  bio: z.string().optional(),
  avatar_url: z.string().nullable().optional(),
  open_to_mentor: z.boolean().optional(),
  cal_com_url: z.string().optional(),
  socials: z.object({
    github: z.string().optional(),
    linkedin: z.string().optional(),
    twitter: z.string().optional(),
    website: z.string().optional(),
  }).optional(),
});

type SaveResult = { success: true } | { success: false; error: string };

/**
 * Update the signed-in member's own profile.
 *
 * There is no `userId` parameter and there must not be one. This runs on the
 * service-role client, which bypasses RLS, so the only thing standing between
 * one member and another's profile was the truthiness of a caller-supplied
 * identifier: it checked "is anyone signed in", not "is this my profile", and
 * then wrote to whatever `auth0_user_id` it was handed. The target is now
 * derived from the session, which cannot be forged.
 *
 * A refused bio comes back as a result: Next.js hides the message of a thrown
 * server action error in production.
 */
export async function updateProfile(input: z.input<typeof ProfileUpdateSchema>): Promise<SaveResult> {
  const session = await auth0.getSession();
  if (!session?.user?.sub) throw new Error("Unauthorized");
  const parsed = ProfileUpdateSchema.safeParse(input);
  if (!parsed.success) throw new Error("Invalid profile data");
  const updates = parsed.data;
  const supabase = createServiceClient();

  // Sanitize all string fields — discard invalid URLs entirely
  const normalizeOptionalUrl = (val: string | undefined): string | undefined =>
    val ? normalizeSocialUrl(val) ?? undefined : undefined

  const sanitized = {
    ...updates,
    full_name: updates.full_name ? sanitizeString(updates.full_name, 100) : updates.full_name,
    bio: updates.bio ? sanitizeString(updates.bio, 2000) : updates.bio,
    avatar_url: updates.avatar_url ? normalizeSocialUrl(updates.avatar_url) ?? null : updates.avatar_url,
    open_to_mentor: updates.open_to_mentor !== undefined ? updates.open_to_mentor : undefined,
    cal_com_url: updates.cal_com_url !== undefined ? normalizeSocialUrl(updates.cal_com_url) ?? null : undefined,
    socials: updates.socials ? {
      github: normalizeOptionalUrl(updates.socials.github),
      linkedin: normalizeOptionalUrl(updates.socials.linkedin),
      twitter: normalizeOptionalUrl(updates.socials.twitter),
      website: normalizeOptionalUrl(updates.socials.website),
    } : undefined,
  }

  const bioError = sanitized.bio ? getBioContactError(sanitized.bio) : null;
  if (bioError) return { success: false, error: bioError };

  const { error } = await supabase
    .from('profiles')
    .update(sanitized)
    .eq('auth0_user_id', session.user.sub);

  if (error) {
    logger.error('Error updating profile:', error);
    throw new Error('Failed to update profile');
  }

  revalidatePath(PROFILE_SETTINGS_PATH);
  return { success: true };
}

/**
 * Make the signed-in member's profile public or private. Like updateProfile,
 * the row comes from the session, so nobody can switch another member's.
 */
export async function setProfileListed(listed: boolean): Promise<SaveResult> {
  const session = await auth0.getSession();
  if (!session?.user?.sub) return { success: false, error: "Please sign in again." };
  const parsed = z.boolean().safeParse(listed);
  if (!parsed.success) return { success: false, error: "Could not save that. Please try again." };
  const supabase = createServiceClient();

  // Bios saved before the contact check existed are checked before they go public.
  if (parsed.data) {
    const { data } = await supabase.from("profiles").select("bio").eq("auth0_user_id", session.user.sub).maybeSingle();
    const bioError = data?.bio ? getBioContactError(data.bio) : null;
    if (bioError) return { success: false, error: bioError };
  }

  const { data: saved, error } = await supabase
    .from("profiles")
    .update({ is_listed: parsed.data })
    .eq("auth0_user_id", session.user.sub)
    .select("id")
    .maybeSingle();
  if (error || !saved) {
    logger.error("[profile] Failed to change profile visibility", error);
    return { success: false, error: "Could not save that. Please try again." };
  }

  revalidatePath(PROFILE_SETTINGS_PATH);
  // Every cached page and route that shows members. The route group is part of the path.
  revalidatePath("/api/members");
  revalidatePath("/p/[slug_id]", "page");
  revalidatePath("/(main)/teams/[team_id]", "page");
  revalidatePath("/(main)/projects/[id]", "page");
  revalidatePath("/(main)/transparency", "page");
  return { success: true };
}

/** Whether the signed-in member owns this profile. Decides what the cached public page adds. */
export async function isOwnProfile(profileId: string): Promise<boolean> {
  const session = await auth0.getSession();
  if (!session?.user?.sub || !z.uuid().safeParse(profileId).success) return false;
  const { data } = await createServiceClient()
    .from("profiles")
    .select("id")
    .eq("id", profileId)
    .eq("auth0_user_id", session.user.sub)
    .maybeSingle();
  return Boolean(data);
}

/**
 * Set (Cloudinary public id) or remove (null) the signed-in member's banner.
 * The row comes from the session, the file must be in that member's own upload
 * folder, and the stored URL comes from Cloudinary, never from the caller.
 */
export async function setProfileBanner(
  publicId: string | null,
): Promise<{ success: true; url: string | null } | { success: false; error: string }> {
  const session = await auth0.getSession();
  if (!session?.user?.sub) return { success: false, error: "Please sign in again." };

  let url: string | null = null;
  if (publicId !== null) {
    const verified = await verifyBannerUpload(publicId, session.user.sub);
    if (!verified.ok) return { success: false, error: verified.error };
    url = verified.url;
  }

  const { data: saved, error } = await createServiceClient()
    .from("profiles")
    .update({ banner_url: url })
    .eq("auth0_user_id", session.user.sub)
    .select("id")
    .maybeSingle();
  if (error || !saved) {
    logger.error("[profile] Failed to save banner", error);
    return { success: false, error: "Could not save your banner. Please try again." };
  }
  revalidatePath("/p/[slug_id]", "page");
  return { success: true, url };
}

/** Minimum waiting period between social profile fetches for the same field. */
const SOCIAL_FETCH_COOLDOWN_MS = 30_000;

/**
 * Fill the signed-in member's GitHub or LinkedIn URL from their provider
 * profile, so they do not have to type it by hand.
 *
 * This is an explicit on-demand step, not an automatic login-time sync. We ask
 * the provider only when it is legitimately linked to the account, we reuse a
 * provider-initiated identity link only for the field it is requested for, and
 * we never overwrite a field the member already set.
 */
export async function fetchProviderSocials(_provider: string): Promise<{ success: boolean; filled: boolean; message: string; socials?: Record<string, string> }> {
  const session = await auth0.getSession();
  if (!session?.user?.sub) throw new Error("Unauthorized");

  const normalized = _provider === "linkedin" ? "linkedin" : _provider === "github" ? "github" : null;
  if (!normalized) throw new Error("Unsupported provider");
  const providerField = normalized;

  const now = Date.now();
  const lastFetchRaw = await getLastSocialFetch(session.user.sub);
  const lastFetch = lastFetchRaw ? new Date(lastFetchRaw).getTime() : 0;
  if (now - lastFetch < SOCIAL_FETCH_COOLDOWN_MS) {
    return { success: false, filled: false, message: "Social profile import is on cooldown. Try again in a moment." };
  }

  const supabase = createServiceClient();

  // Only a legitimately linked provider can be used to fill a profile URL.
  // There is no `linked_accounts` table; linked accounts live in the
  // `profiles.linked_accounts` JSONB array, written by the Auth0 link
  // callback. Read that column for the session's own profile.
  const { data: profileRow, error: profileRowError } = await supabase
    .from("profiles")
    .select("linked_accounts")
    .eq("auth0_user_id", session.user.sub)
    .single();

  if (profileRowError) {
    logger.error("[profile] Failed to read linked accounts", {
      auth0_user_id: session.user.sub,
      error: profileRowError,
    });
    return { success: false, filled: false, message: "Failed to verify linked accounts. Please try again." };
  }

  const linkedAccounts: unknown[] = Array.isArray(profileRow?.linked_accounts)
    ? (profileRow.linked_accounts as unknown[])
    : [];

  const isProviderLinked = linkedAccounts.some(
    (entry): entry is { provider: unknown } =>
      typeof entry === "object" &&
      entry !== null &&
      (entry as { provider: unknown }).provider === providerField
  );

  if (!isProviderLinked) {
    return {
      success: false,
      filled: false,
      message:
        providerField === "github"
          ? "Connect your GitHub account first, then import your profile URL."
          : "Connect your LinkedIn account first, then import your profile URL.",
    };
  }

  const profileUrl = await resolveProviderProfileUrl(providerField, session.user.sub);
  if (!profileUrl) {
    return {
      success: false,
      filled: false,
      message:
        providerField === "github"
          ? "Could not read a GitHub profile URL from your connected account. Check that the account is still public and try again."
          : "Could not read a LinkedIn profile URL from your connected account. Check that the account is still public and try again.",
    };
  }

  const { data: current } = await supabase
    .from("profiles")
    .select("socials")
    .eq("auth0_user_id", session.user.sub)
    .single();

  const existing = ((current?.socials as Record<string, string> | null) ?? {});

  if (existing[providerField]) {
    return {
      success: true,
      filled: false,
      message: `You already have your ${providerField === "github" ? "GitHub" : "LinkedIn"} URL set. Edit it in the fields above instead.`,
      socials: existing,
    };
  }

  const updated = {
    ...existing,
    [providerField]: profileUrl,
  };

  const { error } = await supabase
    .from("profiles")
    .update({ socials: updated, last_social_fetch_at: new Date().toISOString() })
    .eq("auth0_user_id", session.user.sub);

  if (error) {
    logger.error("[profile] Failed to persist fetched social URL", {
      auth0_user_id: session.user.sub,
      error,
    });
    return { success: false, filled: false, message: "Failed to save the imported social URL." };
  }

  await recordSocialFetch(session.user.sub);
  revalidatePath(PROFILE_SETTINGS_PATH);

  return {
    success: true,
    filled: true,
    message: `Imported your ${providerField === "github" ? "GitHub" : "LinkedIn"} URL automatically.`,
    socials: updated,
  };
}

/**
 * Resolve the member's public profile URL for a linked provider via the
 * Auth0 Management API. Mirrors the link-callback auto-population:
 * github -> https://github.com/{nickname}; linkedin -> https://linkedin.com/in/{nickname}
 * only when the nickname is not purely numeric (LinkedIn IDs are numeric).
 * Returns null on any error or when there is no usable nickname.
 */
export async function resolveProviderProfileUrl(
  provider: "github" | "linkedin",
  auth0UserId: string,
): Promise<string | null> {
  let linked: Awaited<ReturnType<typeof getLinkedIdentities>>;
  try {
    linked = await getLinkedIdentities(auth0UserId);
  } catch (error: unknown) {
    logger.error("[profile] Failed to fetch linked identities", {
      auth0_user_id: auth0UserId,
      error,
    });
    return null;
  }

  const identity = linked.find((id) => id.provider === provider);
  const nickname = identity?.profileData?.nickname;
  if (!nickname) return null;

  if (provider === "github") {
    return `https://github.com/${nickname}`;
  }

  // LinkedIn's numeric IDs cannot be used as vanity URL names.
  if (/^\d+$/.test(nickname)) {
    return null;
  }
  return `https://linkedin.com/in/${nickname}`;
}

async function getLastSocialFetch(auth0UserId: string): Promise<string | null> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("last_social_fetch_at")
    .eq("auth0_user_id", auth0UserId)
    .single();
  if (error || !data) return null;
  return data.last_social_fetch_at;
}

async function recordSocialFetch(auth0UserId: string): Promise<void> {
  const supabase = createServiceClient();
  const { error } = await supabase
    .from("profiles")
    .update({ last_social_fetch_at: new Date().toISOString() })
    .eq("auth0_user_id", auth0UserId);
  if (error) {
    logger.error("[profile] Failed to record social fetch timestamp", {
      auth0_user_id: auth0UserId,
      error,
    });
  }
}

/**
 * Mark onboarding tour complete for the signed-in member.
 * Fire-and-forget from the client tour component (was a direct anon
 * write; moved server-side ahead of the RLS lockdown).
 */
export async function completeOnboarding(): Promise<{ success: boolean }> {
  const session = await auth0.getSession();
  if (!session?.user) throw new Error("Unauthorized");
  const supabase = createServiceClient();
  const { error } = await supabase
    .from('profiles')
    .update({ has_completed_onboarding: true })
    .eq('auth0_user_id', session.user.sub);
  if (error) {
    logger.error('Error completing onboarding:', error);
    throw new Error('Failed to save onboarding state');
  }
  return { success: true };
}
