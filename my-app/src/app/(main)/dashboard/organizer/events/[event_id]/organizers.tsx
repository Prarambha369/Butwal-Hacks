"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export interface Organizer {
  id: string;
  name: string;
  bhId: string;
  main: boolean;
}

export function Organizers({ eventId, people, canManage }: { eventId: string; people: Organizer[]; canManage: boolean }) {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<Organizer | null>(null);

  async function send(method: "POST" | "DELETE", body: object): Promise<string> {
    try {
      const res = await fetch(`/api/events/${eventId}/organizers`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) return "";
      const data = await res.json().catch(() => null);
      return data?.error || "Something went wrong. Please try again.";
    } catch {
      return "Something went wrong. Please try again.";
    }
  }

  async function add(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const problem = await send("POST", { identifier });
    setBusy(false);
    setError(problem);
    if (problem) return;
    setIdentifier("");
    toast.success("Organizer added.");
    router.refresh();
  }

  async function remove(person: Organizer) {
    const problem = await send("DELETE", { profile_id: person.id });
    if (problem) toast.error(problem);
    else router.refresh();
  }

  return (
    <div className="bh-card p-6 space-y-4">
      <div>
        <h2 className="text-base font-bold text-primary">Organizers</h2>
        <p className="text-xs text-muted-foreground">People who run this event.</p>
      </div>

      <ul className="divide-y divide-border">
        {people.map((person) => (
          <li key={person.id} className="flex items-center justify-between gap-3 py-2 text-sm">
            <div className="min-w-0">
              <p className="truncate font-medium text-primary">{person.name}</p>
              <p className="text-xs text-muted-foreground">{person.bhId}</p>
            </div>
            {person.main ? (
              <span className="shrink-0 text-xs text-muted-foreground">Main organizer</span>
            ) : canManage ? (
              <button
                type="button"
                onClick={() => setRemoving(person)}
                aria-label={`Remove ${person.name}`}
                className="shrink-0 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-primary hover:bg-surface-hover"
              >
                Remove
              </button>
            ) : null}
          </li>
        ))}
      </ul>

      {canManage && (
        <form onSubmit={add} className="space-y-2">
          <label htmlFor="organizer-identifier" className="text-sm font-medium text-primary">
            BH-ID or email address
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="organizer-identifier"
              value={identifier}
              onChange={(e) => {
                setIdentifier(e.target.value);
                setError("");
              }}
              required
              maxLength={254}
              autoComplete="off"
              aria-describedby={error ? "organizer-error" : undefined}
              className="min-w-0 flex-1 rounded-lg border border-border bg-surface px-3 py-2 text-sm text-primary"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-bh-red-action px-4 py-2 text-sm font-bold text-white hover:bg-deep-red disabled:opacity-50"
            >
              {busy ? "Adding..." : "Add organizer"}
            </button>
          </div>
          {error && (
            <p id="organizer-error" role="alert" className="text-sm text-primary-red">
              {error}
            </p>
          )}
        </form>
      )}

      {removing && (
        <ConfirmDialog
          title="Remove organizer"
          consequence={`${removing.name} will no longer be able to manage this event.`}
          confirmLabel="Remove"
          onConfirm={() => remove(removing)}
          onClose={() => setRemoving(null)}
        />
      )}
    </div>
  );
}
