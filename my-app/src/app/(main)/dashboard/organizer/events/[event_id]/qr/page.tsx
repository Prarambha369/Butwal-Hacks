import { createServiceClient } from "@/utils/supabase";
import { notFound } from "next/navigation";
import { QrCode, Users } from "lucide-react";
import Image from "next/image";
import type { Metadata } from "next";
import QRCode from "qrcode";
import { PrintButton } from "./print-button";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "QR Check-in Codes — Butwal Hacks",
  description: "Generate QR codes for event check-in.",
};

interface RegistrationRow {
  id: string;
  attended: boolean;
  profiles: {
    id: string;
    full_name: string | null;
    bh_id: string | null;
  } | null;
}

export default async function EventQrPage({
  params,
}: {
  params: Promise<{ event_id: string }>;
}) {
  const { event_id } = await params;
  const supabase = createServiceClient();

  const { data: event } = await supabase
    .from("events")
    .select("id, title")
    .eq("id", event_id)
    .single();

  if (!event) notFound();

  const { data: registrations } = await supabase
    .from("event_registrations")
    .select(`
      id,
      attended,
      profiles!inner(id, full_name, bh_id)
    `)
    .eq("event_id", event_id);

  // Made here, not by a QR website: registration ids stay with us and the page needs no outside service.
  const rows = await Promise.all(
    ((registrations ?? []) as unknown as RegistrationRow[]).map(async (row) => ({
      ...row,
      qr: await QRCode.toDataURL(row.id, { width: 240, margin: 1 }),
    })),
  );
  const attendedCount = rows.filter((r) => r.attended).length;

  return (
    <main className="min-h-dvh bg-background pt-28 pb-16 px-6 md:px-20">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-3 mt-1">
              <div className="w-10 h-10 rounded-xl bg-primary-red/10 flex items-center justify-center">
                <QrCode className="w-5 h-5 text-primary-red" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-primary tracking-tight">QR Check-in Codes</h1>
                <p className="text-sm text-muted-foreground">{event.title}</p>
              </div>
            </div>
          </div>
          <div className="flex print:hidden items-center gap-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground font-mono">
              <Users className="w-3.5 h-3.5" />
              {rows.length} registered
            </div>
            <div className="flex items-center gap-2 text-xs text-status-green font-mono">
              {attendedCount} checked in
            </div>
            <PrintButton />
          </div>
        </div>

        {/* QR Code Grid */}
        {rows.length === 0 ? (
          <EmptyState
            icon={<QrCode className="w-12 h-12" />}
            mascot="thinking-puzzled"
            title="No registrations yet"
            description="QR codes will appear here once hackers register for this event."
            actions={[
              { label: "Open event settings", href: `/dashboard/organizer/events/${event_id}`, variant: "primary" },
            ]}
          />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 print:gap-3">
            {rows.map((row) => {
              const p = row.profiles;
              return (
                <div
                  key={row.id}
                  className={`bh-card border p-4 text-center space-y-2 transition-all ${
                    row.attended
                      ? "border-status-green/30 bg-status-green/5"
                      : "border-border"
                  }`}
                >
                  {/* QR Code */}
                  <div className="flex justify-center">
                    <Image
                      src={row.qr}
                      alt={`QR code for ${p?.full_name ?? "attendee"}`}
                      width={120}
                      height={120}
                      className="rounded-lg"
                      unoptimized
                    />
                  </div>
                  {/* Name */}
                  <p className="text-xs font-bold text-primary truncate" title={p?.full_name ?? "Unknown"}>
                    {p?.full_name ?? "Unknown"}
                  </p>
                  {/* BH-ID */}
                  <p className="text-[9px] font-mono text-muted-foreground truncate">
                    {p?.bh_id ?? "—"}
                  </p>
                  {/* Status badge */}
                  {row.attended ? (
                    <span className="inline-block text-[8px] font-bold text-status-green px-1.5 py-0.5 rounded-full bg-status-green/10">
                      CHECKED IN
                    </span>
                  ) : (
                    <span className="inline-block text-[8px] font-mono text-muted-foreground">
                      pending
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
