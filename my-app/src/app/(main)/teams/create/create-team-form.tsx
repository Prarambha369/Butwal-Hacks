"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

export function CreateTeamForm({ events }: { events: { id: string; title: string }[] }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [eventId, setEventId] = useState(events.length === 1 ? events[0].id : "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const trimmed = name.trim();
    if (!trimmed) {
      setError("Give your team a name.");
      return;
    }
    if (!eventId) {
      setError("Choose the event your team is for.");
      return;
    }

    setSubmitting(true);

    try {
      const res = await fetch("/api/teams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed, event_id: eventId }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Failed to create team.");
        setSubmitting(false);
        return;
      }

      toast.success("Team created successfully!");
      router.push(`/teams/${data.team.id}`);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
      toast.error("Network error. Please try again.");
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <label htmlFor="name" className="mb-1.5 block text-sm font-medium text-primary">
          Team Name
        </label>
        <input
          id="name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Team Innovators"
          className="w-full rounded-lg border border-border bg-surface px-4 py-2.5 text-sm text-primary placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary-red/30 transition-all"
          autoFocus
        />
      </div>

      <div>
        <label htmlFor="event" className="mb-1.5 block text-sm font-medium text-primary">
          Event
        </label>
        <select
          id="event"
          value={eventId}
          onChange={(e) => setEventId(e.target.value)}
          className="min-h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-primary focus:outline-none focus:ring-2 focus:ring-primary-red/30"
        >
          <option value="">Choose an event</option>
          {events.map((event) => (
            <option key={event.id} value={event.id}>{event.title}</option>
          ))}
        </select>
        <p className="mt-1.5 text-xs text-muted-foreground">Only events you registered for are listed.</p>
      </div>

      {error && (
        <p role="alert" className="text-sm text-primary-red bg-primary-red/5 rounded-lg px-3 py-2 border border-primary-red/20">
          {error}
        </p>
      )}

      <div className="flex items-center gap-3 pt-2">
        <button
          type="submit"
          disabled={submitting}
          className={`inline-flex items-center gap-2 rounded-full bg-bh-red-action px-6 py-2.5 text-sm font-bold text-white hover:bg-deep-red transition-all active:scale-95 ${submitting ? 'bh-btn-disabled' : ''}`}
        >
          {submitting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Plus className="w-4 h-4" />
          )}
          {submitting ? "Creating..." : "Create Team"}
        </button>
        <Link
          href="/teams"
          className="text-sm font-medium text-muted-foreground hover:text-primary transition-colors"
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}
