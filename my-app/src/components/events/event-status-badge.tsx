import { PHASE_LABEL, type EventPhase } from "@/lib/event-status";
import { cn } from "@/lib/utils";

const STYLE: Record<EventPhase, string> = {
  open: "text-status-green",
  "closing-soon": "text-status-orange",
  live: "text-primary-red",
  past: "text-muted-foreground",
};

const DOT: Record<EventPhase, string> = {
  open: "bg-status-green",
  "closing-soon": "bg-status-orange",
  live: "bg-primary-red motion-safe:animate-pulse",
  past: "bg-text-muted",
};

/**
 * Registration state as text plus a dot, so it reads without color too.
 * `null` phase renders a neutral placeholder of the same size (used before
 * the client knows the time, so nothing reflows when it does).
 */
export function EventStatusBadge({
  phase,
  className,
}: {
  phase: EventPhase | null;
  className?: string;
}) {
  if (!phase) {
    return (
      <span
        aria-hidden="true"
        className={cn("inline-block h-6 w-28 rounded-full bg-muted", className)}
      />
    );
  }
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 font-mono text-xs font-bold",
        STYLE[phase],
        className,
      )}
    >
      <span aria-hidden="true" className={cn("h-1.5 w-1.5 rounded-full", DOT[phase])} />
      {PHASE_LABEL[phase]}
    </span>
  );
}
