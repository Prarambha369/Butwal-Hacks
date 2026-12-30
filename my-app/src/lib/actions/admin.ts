'use server';

import { forgetSuspensions } from "@/lib/suspension";
import { auth0 } from "@/lib/auth0";
import { redirect } from "next/navigation";
import { logger } from '@/lib/logger'
import { createServiceClient } from '@/utils/supabase';
import { revalidatePath } from 'next/cache';
import { accessSubjectFor, isMaintainer } from '@/lib/dashboard-access';

export async function requireMaintainer() {
  const session = await auth0.getSession();
  if (!session?.user) redirect("/auth/login");
  const supabase = createServiceClient();
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("auth0_user_id", session.user.sub)
    .single();

  // The role lookup is the authorization decision, so a failed lookup cannot
  // be treated as "no role required". Previously the error was discarded and
  // an undefined role was compared against "maintainer", which happened to
  // fail closed by accident while giving an operator no signal that the
  // database was unreachable.
  if (error) {
    logger.error("[requireMaintainer] Role lookup failed", {
      code: error.code,
    });
    redirect("/dashboard");
  }

  // One predicate, shared with the layouts and the proxy. Built from the
  // session: `profiles.email` is not evidence of verification, and it is what
  // let an unverified or differently-cased address pass this gate while the
  // maintainer layout refused the same account.
  if (!isMaintainer(accessSubjectFor(session.user, profile))) {
    redirect("/dashboard");
  }
  return session.user.sub;
}

const ALLOWED_ROLES = ["hacker", "organizer", "maintainer", "sponsor", "lead"] as const;

export async function updateUserRole(userId: string, newRole: string) {
  await requireMaintainer();

  // Validate role against allowed list
  if (!ALLOWED_ROLES.includes(newRole as typeof ALLOWED_ROLES[number])) {
    throw new Error(`Invalid role: ${newRole}. Must be one of: ${ALLOWED_ROLES.join(", ")}`);
  }

  const supabase = createServiceClient();
  
  const { data, error } = await supabase
    .from('profiles')
    .update({ role: newRole })
    .eq('id', userId)
    .select();

  if (error) {
    logger.error('Error updating user role:', error);
    throw new Error('Failed to update user role');
  }

  revalidatePath('/dashboard/maintainer/users');
  return { success: true, data };
}

/**
 * Toggle a user's ban status. If banned, unbans them.
 */
export async function toggleBanUser(userId: string, currentlyBanned: boolean) {
  const actorSub = await requireMaintainer();
  const supabase = createServiceClient();

  if (!currentlyBanned) {
    const { data: target, error: targetError } = await supabase
      .from('profiles')
      .select('auth0_user_id')
      .eq('id', userId)
      .single();
    if (targetError || !target) throw new Error('Failed to update user ban status');
    if (target.auth0_user_id === actorSub) throw new Error('You cannot ban your own account');
  }

  const { error } = await supabase
    .from('profiles')
    .update({ is_suspended: !currentlyBanned })
    .eq('id', userId);

  if (error) {
    logger.error('Error toggling user ban:', error);
    throw new Error('Failed to update user ban status');
  }

  forgetSuspensions();
  revalidatePath('/dashboard/maintainer/users');
  return { success: true };
}

/**
 * Soft-revoke a trust marker — sets is_revoked=true and stores the reason.
 * Does NOT delete the marker (maintains the audit trail).
 */
export async function revokeTrustMarker(markerId: string, reason: string) {
  await requireMaintainer();

  if (!reason || reason.trim().length < 5) {
    throw new Error('Revocation reason must be at least 5 characters');
  }

  const supabase = createServiceClient();
  
  const { error } = await supabase
    .from('trust_markers')
    .update({ 
      is_revoked: true, 
      revocation_reason: reason.trim().slice(0, 500),
    })
    .eq('id', markerId);

  if (error) {
    logger.error('Error revoking trust marker:', error);
    throw new Error('Failed to revoke trust marker');
  }

  revalidatePath('/dashboard/maintainer/trust-override');
  revalidatePath('/dashboard/maintainer/users');
  // Public profile pages are ISR-cached. The profile's slug is not known here,
  // and this is a rare maintainer action, so the whole route is refreshed.
  revalidatePath('/p/[slug_id]', 'page');
  return { success: true };
}

/**
 * Reinstate a previously revoked trust marker.
 */
export async function reinstateTrustMarker(markerId: string) {
  await requireMaintainer();
  const supabase = createServiceClient();
  
  const { error } = await supabase
    .from('trust_markers')
    .update({ 
      is_revoked: false, 
      revocation_reason: null,
    })
    .eq('id', markerId);

  if (error) {
    logger.error('Error reinstating trust marker:', error);
    throw new Error('Failed to reinstate trust marker');
  }

  revalidatePath('/dashboard/maintainer/trust-override');
  revalidatePath('/dashboard/maintainer/users');
  // Public profile pages are ISR-cached. The profile's slug is not known here,
  // and this is a rare maintainer action, so the whole route is refreshed.
  revalidatePath('/p/[slug_id]', 'page');
  return { success: true };
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Revalidate every surface a certificate status change is visible on.
 * Only the public profile is ISR-cached today, but each path is named so a
 * future cache added to one of the others stays correct.
 */
function revalidateCertificateSurfaces() {
  revalidatePath('/dashboard/maintainer/trust-override');
  revalidatePath('/verify/[markerId]', 'page');
  revalidatePath('/p/[slug_id]', 'page');
  revalidatePath('/dashboard/hacker/certificates');
  revalidatePath('/dashboard/organizer/events/[event_id]/certificates', 'page');
}

/**
 * Revoke a certificate — sets status='revoked' and stores the reason.
 * Does NOT delete the certificate or touch delivery records, and only
 * transitions `issued` -> `revoked` so a `void` certificate is left alone.
 */
export async function revokeCertificate(certificateId: string, reason: string) {
  await requireMaintainer();

  if (!UUID_PATTERN.test(certificateId)) {
    throw new Error('Invalid certificate id');
  }
  if (!reason || reason.trim().length < 5) {
    throw new Error('Revocation reason must be at least 5 characters');
  }

  const supabase = createServiceClient();

  const { data, error } = await supabase
    .from('certificates')
    .update({
      status: 'revoked',
      revocation_reason: reason.trim().slice(0, 500),
    })
    .eq('id', certificateId)
    .eq('status', 'issued')
    .select('id');

  if (error) {
    logger.error('Error revoking certificate:', error);
    throw new Error('Failed to revoke certificate');
  }
  if (!data || data.length === 0) {
    throw new Error('Certificate not found or not active');
  }

  revalidateCertificateSurfaces();
  return { success: true };
}

/**
 * Reinstate a revoked certificate — sets status='issued' and clears the reason.
 * Only transitions `revoked` -> `issued`; `void` certificates never change.
 */
export async function reinstateCertificate(certificateId: string) {
  await requireMaintainer();

  if (!UUID_PATTERN.test(certificateId)) {
    throw new Error('Invalid certificate id');
  }

  const supabase = createServiceClient();

  const { data, error } = await supabase
    .from('certificates')
    .update({
      status: 'issued',
      revocation_reason: null,
    })
    .eq('id', certificateId)
    .eq('status', 'revoked')
    .select('id');

  if (error) {
    logger.error('Error reinstating certificate:', error);
    throw new Error('Failed to reinstate certificate');
  }
  if (!data || data.length === 0) {
    throw new Error('Certificate not found or not revoked');
  }

  revalidateCertificateSurfaces();
  return { success: true };
}

export async function getAdminUserStats() {
  await requireMaintainer();
  const supabase = createServiceClient();
  
  const { count, error } = await supabase
    .from('profiles')
    .select('*', { count: 'exact', head: true });

  if (error) {
    logger.error('Error fetching user stats:', error);
    throw new Error('Failed to fetch user stats');
  }

  return { totalUsers: count || 0 };
}

/**
 * Get pending role requests (Maintainer only).
 */
export async function getPendingRoleRequests() {
  await requireMaintainer();
  const supabase = createServiceClient();

  const { data: requests } = await supabase
    .from("role_requests")
    .select("*")
    .eq("status", "pending")
    .order("created_at", { ascending: false });

  return requests ?? [];
}

/**
 * Approve a pending role request — updates the user's role and marks the request as approved.
 */
export async function approveRoleRequest(requestId: string) {
  await requireMaintainer();
  const supabase = createServiceClient();

  // Get the request
  const { data: req, error: reqError } = await supabase
    .from("role_requests")
    .select("*")
    .eq("id", requestId)
    .single();

  if (reqError || !req) throw new Error("Role request not found.");
  if (req.status !== "pending") throw new Error("Request has already been processed.");

  // Update the user's role
  const { error: updateError } = await supabase
    .from("profiles")
    .update({ role: req.requested_role })
    .eq("auth0_user_id", req.auth0_user_id);

  if (updateError) {
    throw new Error("Failed to approve request.");
  }

  // Update request status
  const session = await auth0.getSession();
  const { error: statusError } = await supabase
    .from("role_requests")
    .update({
      status: "approved",
      reviewed_by: session?.user?.sub,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", requestId);

  if (statusError) throw new Error("Failed to update request status.");

  revalidatePath("/dashboard/maintainer/users");
  return { success: true, user: { auth0_user_id: req.auth0_user_id, role: req.requested_role } };
}

/**
 * Reject a pending role request.
 */
export async function rejectRoleRequest(requestId: string) {
  await requireMaintainer();
  const supabase = createServiceClient();

  const session = await auth0.getSession();
  const { error } = await supabase
    .from("role_requests")
    .update({
      status: "rejected",
      reviewed_by: session?.user?.sub,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", requestId);

  if (error) throw new Error("Failed to reject request.");

  revalidatePath("/dashboard/maintainer/users");
  return { success: true };
}

export async function getAllUsers() {
  await requireMaintainer();
  const supabase = createServiceClient();
  
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    logger.error('Error fetching all users:', error);
    throw new Error('Failed to fetch users');
  }

  return data || [];
}

