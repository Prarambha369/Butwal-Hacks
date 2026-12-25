"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import EventCreationForm, { type EditableEvent } from "@/components/organizer/event-creation-form";
import { deleteEvent, setEventPublished } from "@/lib/actions/event-management";

export function EventActions({
  event,
  isPublished,
  registrationCount,
}: {
  event: EditableEvent;
  isPublished: boolean;
  registrationCount: number;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);

  async function publish(next: boolean) {
    setSaving(true);
    try {
      const result = await setEventPublished(event.id, next);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(next ? "Published. People can now see it and register." : "Unpublished. Only you can see it now.");
      router.refresh();
    } catch {
      toast.error("Could not reach the server. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        <Button variant="ghost" aria-expanded={editing} onClick={() => setEditing(!editing)}>
          <Pencil /> {editing ? "Stop editing" : "Edit event"}
        </Button>
        {isPublished ? (
          <Button variant="ghost" disabled={saving} onClick={() => setConfirming(true)}>
            <EyeOff /> Unpublish
          </Button>
        ) : (
          <Button disabled={saving} onClick={() => publish(true)}>
            <Eye /> {saving ? "Publishing..." : "Publish event"}
          </Button>
        )}
      </div>

      {editing && (
        <EventCreationForm
          event={event}
          onSaved={() => {
            setEditing(false);
            router.refresh();
          }}
        />
      )}

      {confirming && (
        <ConfirmDialog
          title="Unpublish this event?"
          entityName={event.title}
          consequence={
            registrationCount > 0
              ? `The public page goes away and nobody new can register. The ${registrationCount} people already registered stay on your list, but they will not see the page. You can publish it again later.`
              : "The public page goes away and nobody can register. You can publish it again later."
          }
          confirmLabel="Unpublish event"
          onConfirm={() => publish(false)}
          onClose={() => setConfirming(false)}
        />
      )}
    </div>
  );
}

export function DeleteEventButton({ eventId, title, blocked }: { eventId: string; title: string; blocked: boolean }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);

  async function remove() {
    try {
      const result = await deleteEvent(eventId);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Event deleted.");
      router.push("/dashboard/organizer/events");
    } catch {
      toast.error("Could not reach the server. Try again.");
    }
  }

  return (
    <>
      <Button variant="ghost" className="w-full" disabled={blocked} onClick={() => setConfirming(true)}>
        <Trash2 /> Delete event
      </Button>
      {confirming && (
        <ConfirmDialog
          title="Delete this event?"
          entityName={title}
          consequence="The event and its settings are deleted for good. This cannot be undone."
          confirmLabel="Delete event"
          irreversible
          onConfirm={remove}
          onClose={() => setConfirming(false)}
        />
      )}
    </>
  );
}
