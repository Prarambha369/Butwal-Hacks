"use server";

import { logger } from "@/lib/logger";
import { createServiceClient } from "@/utils/supabase";
import { resolveProfileId } from "@/lib/profile-resolver";
import { bustCache } from "@/lib/cache";

export async function claimTrustMarker(token: string) {
  try {
    const supabase = createServiceClient();
    const profileId = await resolveProfileId();

    const { data: claimRecord } = await supabase
      .from("claim_tokens")
      .select("*, trust_markers!inner(id)")
      .eq("token", token)
      .maybeSingle();

    if (!claimRecord || claimRecord.is_claimed || !(new Date(claimRecord.expires_at) > new Date())) {
      throw new Error("Invalid or expired claim token");
    }

    // One conditional write, so two requests cannot both claim the marker.
    const { data: claimed, error } = await supabase
      .from("trust_markers")
      .update({ is_claimed: true, profile_id: profileId })
      .eq("id", claimRecord.trust_markers.id)
      .not("is_claimed", "is", true)
      .select("id");

    if (error) throw error;
    if (!claimed?.length) throw new Error("This marker has already been claimed");

    const { error: tokenError } = await supabase
      .from("claim_tokens")
      .update({ is_claimed: true, claimed_by: profileId, claimed_at: new Date().toISOString() })
      .eq("token", token);
    if (tokenError) logger.error("Error marking claim token used:", tokenError);

    // Bust Redis cache for the claiming user's profile
    const { data: p } = await supabase.from("profiles").select("bh_id").eq("id", profileId).single();
    if (p?.bh_id) await bustCache(`profile:bh_id:${p.bh_id}`);

    return { success: true };
  } catch (error) {
    logger.error("Error claiming trust marker:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to claim marker",
    };
  }
}
