import { createServiceClient } from "@/utils/supabase";
import { resolveVerifiable, isCertificateActive, isClaimed } from "@/lib/verify/resolve";
import { auth0 } from "@/lib/auth0";
import { accessSubjectFor, canManageEvent } from "@/lib/dashboard-access";
import { resolveTemplateForEvent } from "@/lib/certificates/templates";
import { renderCertificate } from "@/lib/certificates/render";
import { normaliseTemplate } from "@/lib/certificates/template";
import { isCertificateNumber, normalizeCertificateNumber } from "@/lib/certificates/number";
import { renderHackday2026Certificate } from "@/lib/certificates/hackday-2026";
import { SITE_URL } from "@/lib/constants";
import { logger } from "@/lib/logger";
import { isCoOrganizer } from "@/lib/event-organizers";

/**
 * `GET /api/certificates/[id]/pdf` — the printable certificate.
 *
 * This is what the template system exists to produce, and it is why the
 * delivery email links here rather than attaching a file: the artwork is
 * rendered fresh from the current template, so a design fix reaches everyone
 * who has not printed yet, and a revoked certificate cannot be printed at all.
 *
 * No authentication once claimed. A certificate is a credential whose whole
 * purpose is to be shown to a third party, and `[id]` is either an unguessable
 * UUID or a validated `certificate_number`. Until its owner claims it, only the
 * event's managers may print it. The PDF is also `no-store`, so it is never
 * served from a CDN cache -- a cached copy would outlive a revocation.
 */

export const dynamic = "force-dynamic";

function errorResponse(status: number, message: string, extra?: Record<string, string>) {
  return new Response(JSON.stringify({ error: message, ...extra }), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

/** The event's organizers or a maintainer may print a certificate before it is claimed. */
async function mayManage(supabase: ReturnType<typeof createServiceClient>, eventId: string) {
  const session = await auth0.getSession().catch(() => null);
  if (!session?.user) return false;
  const [{ data: caller }, { data: event }] = await Promise.all([
    supabase.from("profiles").select("id, role").eq("auth0_user_id", session.user.sub).maybeSingle(),
    supabase.from("events").select("organizer_id").eq("id", eventId).maybeSingle(),
  ]);
  if (!caller || !event) return false;
  return (
    canManageEvent(accessSubjectFor(session.user, caller), event.organizer_id === caller.id) ||
    isCoOrganizer(supabase, eventId, caller.id)
  );
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  const isUuid = Boolean(id && /^[0-9a-f-]{36}$/i.test(id));
  const normalizedNumber = normalizeCertificateNumber(id);
  if (!id || (!isUuid && !isCertificateNumber(id))) {
    return errorResponse(400, "Malformed certificate id");
  }

  const lookupId = normalizedNumber ?? id;
  const supabase = createServiceClient();
  const verifiable = await resolveVerifiable(supabase, lookupId);

  if (!verifiable) return errorResponse(404, "Certificate not found");

  // A marker id can land here if someone bookmarks this path. Redirecting to
  // the verification page is more useful than an error.
  if (verifiable.kind === "marker") {
    return new Response(null, {
      status: 307,
      headers: { Location: `/verify/${lookupId}` },
    });
  }

  const { certificate } = verifiable;

  if (!isCertificateActive(certificate.status)) {
    return errorResponse(410, "This certificate has been revoked", {
      status: certificate.status ?? "revoked",
    });
  }

  const eventId = (certificate.events as { id?: string } | null)?.id;
  if (!eventId) return errorResponse(422, "This certificate is not linked to an event");

  if (!isClaimed(certificate.profile) && !(await mayManage(supabase, eventId))) {
    return errorResponse(403, "This certificate has not been claimed by its owner yet");
  }

  const recipientName = certificate.profile?.full_name ?? "";
  // Pinned to Nepal time, not the server's zone. Without this the printed day
  // depends on where the render ran: Vercel is UTC, a laptop in Kathmandu is
  // +05:45, so a certificate issued at 18:30 UTC printed "October 1" in
  // production and "October 2" in development. issue_date is TIMESTAMPTZ, so
  // the discrepancy was real and silent. A date-only fixture never showed it
  // because +05:45 does not cross midnight for a midnight-UTC timestamp.
  const issueDateLabel = new Date(certificate.issue_date).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Katmandu",
  });

  const publicId = certificate.certificate_number?.trim() || certificate.id;
  const verifyUrl = `${SITE_URL}/verify/${publicId}`;

  try {
    let bytes: Uint8Array;
    let warnings: string[];

    if (certificate.design === "hackday-2026") {
      ({ bytes, warnings } = await renderHackday2026Certificate({
        fullName: recipientName,
        teamName: certificate.team_name ?? null,
        award: certificate.award ?? null,
        certificateNumber: certificate.certificate_number ?? "",
        issueDate: certificate.issue_date,
        verifyUrl,
      }));
    } else {
      const values: Record<string, string> = {
        name: recipientName,
        email: certificate.profile?.email ?? "",
        bh_id: certificate.profile?.bh_id ?? "",
        title: "Certificate of Participation",
        date: issueDateLabel,
        event: (certificate.events as { title?: string } | null)?.title ?? "",
      };

      // No template is a supported state, not an error: fall back to a plain
      // layout so a certificate is never undownloadable because nobody has
      // designed one yet.
      const template = await resolveTemplateForEvent(eventId);
      const tpl = template ?? normaliseTemplate({ name: "Built-in" });

      ({ bytes, warnings } = await renderCertificate({
        template: tpl,
        values,
        verifyUrl: `${SITE_URL}/verify/${id}`,
      }));
    }

    if (warnings.length > 0) {
      // Surfaced rather than swallowed: a silently degraded certificate looks
      // identical to a correct one until a recipient notices.
      logger.warn("certificate.pdf.warnings", { id: certificate.id, warnings });
    }

    // Counting goes through a function so the increment is atomic; a plain
    // upsert here would reset the counter to 1 on every print.
    const { error: countError } = await supabase.rpc("record_certificate_download", {
      p_certificate_id: certificate.id,
      p_event_id: eventId,
    });
    // Deliberately not fatal. A missing download count is an audit-trail
    // problem, and failing the request would hand the recipient a broken
    // certificate for it. But it was previously discarded entirely, so the
    // counter could be permanently frozen at 0 with nothing logged.
    if (countError) {
      logger.warn("certificate.pdf.download_count_failed", {
        id: certificate.id,
        error: countError.message,
      });
    }

    const safeName = (recipientName || "certificate")
      .replace(/[^a-zA-Z0-9 ]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .slice(0, 60);

    return new Response(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="butwal-hacks-${safeName || "certificate"}.pdf"`,
        "Cache-Control": "no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    logger.error("certificate.pdf.render_failed", {
      id: certificate.id,
      error: err instanceof Error ? err.message : String(err),
    });
    return errorResponse(500, "Could not render this certificate");
  }
}
