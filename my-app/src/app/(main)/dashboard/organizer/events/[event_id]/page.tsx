import { createServiceClient } from "@/utils/supabase";
import { auth0 } from "@/lib/auth0";
import { accessSubjectFor, isMaintainer } from "@/lib/dashboard-access";
import { Organizers } from "./organizers";
import { eventFinishedLabel } from "@/lib/event-closure";
import { logger } from "@/lib/logger";
import { notFound } from "next/navigation";
import { formatEventTimeRange, hasEnded } from "@/lib/event-status";
import { formatDualDate } from "@/lib/nepali-date";
import {
  Calendar,
  MapPin,
  Users,
  Lock,
  Unlock,
  AlertCircle,
  GraduationCap,
  FileDown,
  QrCode,
  ScanQrCode,
  Image as ImageIcon,
  ChevronRight
} from "lucide-react";
import Link from "next/link";

import { CloseEventClientButton } from "./close-event-button";
import { EventSlugEditor } from "./slug-editor";
import { DeleteEventButton, EventActions } from "./event-actions";
import { CertificateExportButton } from "./certificate-export-button";
import { BannerUploadButton } from "@/components/organizer/banner-upload-button";
import { buildPageMetadata } from "@/lib/seo"


export async function generateMetadata() {
  return { ...buildPageMetadata({title: "Event Details", description: "View event details", path: "/dashboard/organizer/events", keywords: []}) };
}

export default async function EventDetailsPage({
  params,
}: {
  params: Promise<{ event_id: string }>;
}) {
  const { event_id } = await params;
  const supabase = createServiceClient();

  const { data: event, error } = await supabase
    .from("events")
    .select("*")
    .eq("id", event_id)
    .single();

  if (error || !event) {
    notFound();
  }

  const { count: registrationCount } = await supabase
    .from("event_registrations")
    .select("id", { count: "exact", head: true })
    .eq("event_id", event_id);

  // Check if certificates exist for this event (to enable export button)
  const { count: certCount } = await supabase
    .from("certificates")
    .select("id", { count: "exact", head: true })
    .eq("event_id", event_id);

  // There is no "closed" column: closing an event unpublishes it and issues its certificates.
  // An event closed early with nobody to certify looks like a draft, so the text below fits both.
  const closed = !event.is_published && ((certCount ?? 0) > 0 || hasEnded(event));

  // The layout already checked that the caller runs this event.
  const session = await auth0.getSession();
  const { data: caller } = await supabase
    .from("profiles")
    .select("id, role")
    .eq("auth0_user_id", session?.user?.sub ?? "none")
    .maybeSingle();
  // Co-organizers cannot close, delete or change organizers.
  const isOwner =
    caller?.id === event.organizer_id || isMaintainer(accessSubjectFor(session?.user, caller));

  const { data: coRows } = await supabase
    .from("event_organizers")
    .select("profile_id")
    .eq("event_id", event_id)
    .order("created_at");
  const organizerIds = [event.organizer_id, ...(coRows ?? []).map((r) => r.profile_id as string)];
  const { data: organizerProfiles } = await supabase
    .from("profiles")
    .select("id, full_name, bh_id")
    .in("id", organizerIds);
  const organizers = organizerIds.flatMap((id) => {
    const p = (organizerProfiles ?? []).find((row) => row.id === id);
    return p ? [{ id, name: p.full_name || "Unnamed", bhId: p.bh_id ?? "", main: id === event.organizer_id }] : [];
  });

  // A failed read keeps closing unavailable and leaves the rest of the page up.
  let finished: string | null = null;
  let unchecked = false;
  try {
    finished = await eventFinishedLabel(supabase, event);
  } catch (err) {
    unchecked = true;
    logger.error("[event overview] closure status read failed", err);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <nav aria-label="Breadcrumb" className="mb-1.5">
            <ol className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <li>
                <Link
                  href="/dashboard/organizer/events"
                  prefetch={false}
                  className="transition-colors hover:text-bh-red-action"
                >
                  Events
                </Link>
              </li>
              <li aria-hidden="true">
                <ChevronRight className="h-3 w-3 opacity-40" />
              </li>
              <li>
                <span aria-current="page">{event.title}</span>
              </li>
            </ol>
          </nav>
          <h1 className="text-3xl font-bold tracking-tight text-primary">{event.title}</h1>
          <p className="text-sm text-muted-foreground">Organizer Command Center</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link 
            href={`/dashboard/organizer/events/${event_id}/attendees`}
            prefetch={false}
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-4 py-2 text-sm font-medium text-primary hover:bg-surface-hover transition-all"
          >
            <Users className="w-4 h-4" />
            Attendees
          </Link>
          <Link 
            href={`/dashboard/organizer/events/${event_id}/teams`}
            prefetch={false}
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-4 py-2 text-sm font-medium text-primary hover:bg-surface-hover transition-all"
          >
            <GraduationCap className="w-4 h-4" />
            Teams
          </Link>
          <Link 
            href={`/dashboard/organizer/events/${event_id}/qr`}
            prefetch={false}
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-4 py-2 text-sm font-medium text-primary hover:bg-surface-hover transition-all"
          >
            <QrCode className="w-4 h-4" />
            QR Codes
          </Link>
          <Link 
            href={`/dashboard/organizer/events/${event_id}/scan`}
            prefetch={false}
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-4 py-2 text-sm font-medium text-primary hover:bg-surface-hover transition-all"
          >
            <ScanQrCode className="w-4 h-4" />
            Scan
          </Link>
          <Link 
            href={`/dashboard/organizer/events/${event_id}/photos`}
            prefetch={false}
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-4 py-2 text-sm font-medium text-primary hover:bg-surface-hover transition-all"
          >
            <ImageIcon className="w-4 h-4" />
            Photos
          </Link>
        </div>
      </div>

      <EventActions
        event={{
          id: event.id,
          title: event.title,
          description: event.description,
          start_date: event.start_date,
          end_date: event.end_date,
          location: event.location,
        }}
        isPublished={event.is_published}
        registrationCount={registrationCount ?? 0}
      />

      <div className="grid gap-6 md:grid-cols-3">
        <div className="min-w-0 space-y-6 md:col-span-2">
        <div className="bh-card p-6 space-y-5">
          <div>
            <h2 className="text-base font-bold text-primary">Event Overview</h2>
            <p className="text-xs text-muted-foreground">General information and configuration</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <Calendar className="w-4 h-4" />
              <span>
                {formatDualDate(new Date(event.start_date))} — {formatDualDate(new Date(event.end_date))}
                <br />
                {formatEventTimeRange(event)}
              </span>
            </div>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <MapPin className="w-4 h-4" />
              <span>{event.location || "Virtual / TBD"}</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <Users className="w-4 h-4" />
              <span>{registrationCount || 0} Registered Participants</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              {event.is_published ? (
                <><Unlock className="w-4 h-4 text-status-green" /> <span>Status: Published</span></>
              ) : (
                <><Lock className="w-4 h-4 text-primary-red" /> <span>Status: {closed ? "Closed" : "Not published, only you can see it"}</span></>
              )}
            </div>
          </div>
          <div className="border-t border-border pt-4 space-y-2">
            <h4 className="text-sm font-bold text-primary">Description</h4>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {event.description || "No description provided."}
            </p>
          </div>
        </div>

        <Organizers eventId={event_id} people={organizers} canManage={isOwner} />
        </div>

        <div className="space-y-4">
          {/* Closure Actions */}
          {isOwner && (
          <div className="bh-card p-6 border-primary-red/20 space-y-5">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-primary-red" />
              <h2 className="text-base font-bold text-primary">Closure Actions</h2>
            </div>
            <p className="text-xs text-muted-foreground">
              {unchecked
                ? "Could not check this event's certificates. Reload the page to try again."
                : finished
                ? "This event is over. There is nothing left to close."
                : "Closing an event will stop registrations and automatically issue certificates to attended participants."}
            </p>
            <CloseEventButton eventId={event_id} isPublished={event.is_published} closed={closed} finished={unchecked ? "Closing is unavailable" : finished} />
            {!finished && !unchecked && (
              <p className="text-[11px] text-center text-muted-foreground">
                This action is irreversible.
              </p>
            )}
          </div>
          )}

          {/* Public URL */}
          <EventSlugEditor
            eventId={event_id}
            currentSlug={event.slug}
            title={event.title}
          />

          {/* Certificate Export */}
          <div className="bh-card p-6 space-y-4">
            <div className="flex items-center gap-2">
              <FileDown className="w-5 h-5 text-primary-red" />
              <h2 className="text-base font-bold text-primary">Certificate Export</h2>
            </div>
            <p className="text-xs text-muted-foreground">
              Download all certificates for this event as a single PDF with one page per participant. Includes event details, attendee name, BH-ID, and issue date.
            </p>
            <CertificateExportButton eventId={event_id} hasCertificates={(certCount ?? 0) > 0} />
          </div>

          {/* Banner */}
          <div className="bh-card p-6 space-y-4">
            <div className="flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-primary-red" />
              <h2 className="text-base font-bold text-primary">Banner</h2>
            </div>
            <p className="text-xs text-muted-foreground">
              Shown on the event card in /events and as the hero and share image on the event page.
            </p>
            <BannerUploadButton
              eventId={event_id}
              eventTitle={event.title}
              currentBannerUrl={event.banner_url}
            />
          </div>

          {isOwner && (
          <div className="bh-card p-6 space-y-4">
            <h2 className="text-base font-bold text-primary">Delete event</h2>
            <p className="text-xs text-muted-foreground">
              {registrationCount
                ? "People have registered, so this event cannot be deleted. You can unpublish it instead."
                : "For an event made by mistake. You can only delete it while nobody has registered."}
            </p>
            <DeleteEventButton eventId={event_id} title={event.title} blocked={Boolean(registrationCount)} />
          </div>
          )}
        </div>
      </div>
    </div>
  );
}

async function CloseEventButton({ eventId, isPublished, closed, finished }: { eventId: string, isPublished: boolean, closed: boolean, finished: string | null }) {
  if (finished || !isPublished) {
    return (
      <button disabled className="w-full rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-medium text-muted-foreground cursor-not-allowed">
        {finished ?? (closed ? "Event Already Closed" : "The event is not published")}
      </button>
    );
  }

  return <CloseEventClientButton eventId={eventId} />;
}
