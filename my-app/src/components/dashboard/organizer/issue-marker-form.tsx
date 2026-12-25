"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Save, AlertCircle, CalendarDays, CheckCircle, Copy, Loader2, Mail, ShieldCheck } from "lucide-react";

import { toast } from "sonner";

interface IssueMarkerFormProps {
  /** Events this person may issue for. */
  events: { id: string; title: string }[];
  /** Maintainers may issue a marker that belongs to no event. */
  eventOptional: boolean;
}

export function IssueMarkerForm({ events, eventOptional }: IssueMarkerFormProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string; claimUrl?: string } | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsSubmitting(true);
    setResult(null);

    const { eventId, ...fields } = Object.fromEntries(new FormData(e.currentTarget));

    try {
      const res = await fetch("/api/v1/issue-marker", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(eventId ? { ...fields, eventId } : fields),
      });
      const data = await res.json();
      if (res.ok) {
        setResult({
          success: true,
          claimUrl: data.claim_url,
          message: !data.ghost
            ? "Done. The marker is on their profile now."
            : data.emailed
              ? "They have no account yet, so we emailed them a link to claim it. You can also send it yourself:"
              : "They have no account yet, and our email did not go out. Send them this link to claim it:",
        });
        toast.success("Marker issued");
        router.refresh();
      } else {
        setResult({ success: false, message: data.error || "The marker was not issued. Please try again." });
      }
    } catch {
      setResult({ success: false, message: "The marker was not issued. Check your connection and try again." });
    }

    setIsSubmitting(false);
  }

  if (events.length === 0 && !eventOptional) {
    return (
      <p className="text-sm text-muted-foreground">
        You can issue markers for events you organize. Create your first event, then come back here.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Email Field */}
      <div className="space-y-2">
        <label className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-2">
          <Mail size={14} /> Recipient Email
        </label>
        <input
          name="email"
          type="email"
          required
          placeholder="hacker@example.com"
          className="bh-input"
          disabled={isSubmitting}
        />
        <p className="text-[10px] text-muted-foreground">
          If this email doesn&apos;t have an account yet, a claim link will be sent.
        </p>
      </div>

      <div className="space-y-2">
        <label
          htmlFor="marker-event"
          className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-2"
        >
          <CalendarDays size={14} /> Event
        </label>
        <select id="marker-event" name="eventId" required={!eventOptional} className="bh-select" disabled={isSubmitting}>
          <option value="">{eventOptional ? "Not for an event" : "Choose an event"}</option>
          {events.map((event) => (
            <option key={event.id} value={event.id}>
              {event.title}
            </option>
          ))}
        </select>
      </div>

      {/* Marker Type */}
      <div className="space-y-2">
        <label className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-2">
          <ShieldCheck size={14} /> Marker Type
        </label>
        <select
          name="type"
          required
          className="bh-select"
          disabled={isSubmitting}
        >
          <option value="achievement">Achievement</option>
          <option value="verification">Verification</option>
          <option value="special_recognition">Special Recognition</option>
          <option value="role_based">Role-Based Marker</option>
          <option value="participation">Participation</option>
        </select>
      </div>

      {/* Title */}
      <div className="space-y-2">
        <label className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Marker Title</label>
        <input
          name="title"
          type="text"
          required
          minLength={2}
          maxLength={200}
          placeholder="e.g. Community Pillar, Hackathon Winner, Top Mentor"
          className="bh-input"
          disabled={isSubmitting}
        />
      </div>

      {/* Description */}
      <div className="space-y-2">
        <label className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
          Description &amp; Justification
        </label>
        <textarea
          name="description"
          required
          minLength={5}
          maxLength={2000}
          rows={4}
          className="bh-textarea"
          placeholder="Describe why this marker is being issued and what the recipient did..."
          disabled={isSubmitting}
        />
      </div>

      {/* Result Banner */}
      {result && (
        <div
          className={`flex items-start gap-3 p-4 rounded-lg text-sm ${
            result.success
              ? "bg-status-green/10 border border-status-green/30 text-status-green"
              : "bg-primary-red/10 border border-primary-red/30 text-primary-red"
          }`}
        >
          {result.success ? <CheckCircle size={18} className="mt-0.5 shrink-0" /> : <AlertCircle size={18} className="mt-0.5 shrink-0" />}
          <div className="min-w-0 space-y-2">
            <p>{result.message}</p>
            {result.claimUrl && (
              // Text to copy, not a link: opening it signed in claims the marker for yourself.
              <div className="flex flex-wrap items-center gap-2">
                <code className="break-all text-xs text-foreground">{result.claimUrl}</code>
                <button
                  type="button"
                  onClick={() =>
                    navigator.clipboard.writeText(result.claimUrl!).then(
                      () => toast.success("Link copied"),
                      () => toast.error("Could not copy. Select the link and copy it."),
                    )
                  }
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-bold text-primary hover:bg-surface-hover"
                >
                  <Copy size={14} /> Copy link
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Submit */}
      <div className="flex justify-end pt-4">          <button
          type="submit"
          disabled={isSubmitting}
          className={`inline-flex items-center gap-2 rounded-lg bg-bh-red-action px-5 py-2.5 text-sm font-bold text-white transition-all hover:bg-deep-red ${isSubmitting ? 'bh-btn-disabled' : ''}`}
        >
          {isSubmitting ? (
            <>
              <Loader2 size={18} className="animate-spin" />
              Issuing...
            </>
          ) : (
            <>
              <Save size={18} />
              Issue Marker
            </>
          )}
        </button>
      </div>
    </form>
  );
}
