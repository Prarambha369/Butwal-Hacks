"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link, { useLinkStatus } from "next/link";
import { Check, ChevronDown, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { DashboardId } from "@/lib/dashboard-access";
import type { DashboardChoices } from "@/lib/dashboard-choices";

const NAMES: Record<DashboardId, string> = {
  hacker: "Hacker",
  organizer: "Organizer",
  maintainer: "Maintainer",
};

/** Shows, in the menu itself, that the chosen dashboard is on its way. */
function Opening() {
  const { pending } = useLinkStatus();
  return pending ? (
    <span role="status">
      <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden="true" />
      <span className="sr-only">Opening</span>
    </span>
  ) : null;
}

/**
 * The dashboard switch at the top of every dashboard sidebar. `current` is the
 * dashboard that is open; `choices` comes from the server, so it only ever
 * lists dashboards this person can open.
 */
export function DashboardRoleSwitcher({
  current,
  slugId,
  choices,
}: {
  current: DashboardId;
  slugId: string;
  choices: DashboardChoices;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    const outside = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Only the menu closes, not the phone drawer around it.
      e.stopPropagation();
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("mousedown", outside);
    document.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("mousedown", outside);
      document.removeEventListener("keydown", escape, true);
    };
  }, [open]);

  const identity = (
    <span className="min-w-0 flex-1 text-left">
      <span className="block text-sm font-bold text-primary">{NAMES[current]} dashboard</span>
      <span className="block truncate font-mono text-xs text-muted-foreground">{slugId}</span>
    </span>
  );

  return (
    <div ref={ref} className="relative">
      {choices.open.length > 1 ? (
        <button
          ref={trigger}
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={listId}
          className="flex min-h-[64px] w-full items-center gap-2 px-4 py-3 hover:bg-surface-hover [[role=dialog]_&]:pr-14"
        >
          {identity}
          <ChevronDown
            className={cn("h-4 w-4 shrink-0 text-muted-foreground", open && "rotate-180")}
            aria-hidden="true"
          />
        </button>
      ) : (
        <div className="flex min-h-[64px] items-center px-4 py-3">{identity}</div>
      )}

      {open && (
        <ul
          id={listId}
          aria-label="Switch dashboard"
          className="bh-card absolute left-2 right-2 top-full z-50 mt-1 rounded-xl border-border p-1.5 shadow-xl"
        >
          {choices.open.map((id) => (
            <li key={id}>
              <Link
                href={`/dashboard/${id}`}
                // A prefetch here is a session check and role query per link.
                prefetch={false}
                aria-current={id === current ? "page" : undefined}
                onClick={() => {
                  if (id === current) setOpen(false);
                }}
                className={cn(
                  "flex min-h-[44px] items-center justify-between gap-2 rounded-lg px-3 text-sm font-medium text-primary hover:bg-surface-hover",
                  id === current && "bg-primary-red/10 font-bold",
                )}
              >
                {NAMES[id]}
                {id === current ? <Check className="h-4 w-4" aria-hidden="true" /> : <Opening />}
              </Link>
            </li>
          ))}
        </ul>
      )}

      {choices.organizerRequest && (
        <Link
          href="/dashboard/hacker/organizer-request"
          prefetch={false}
          className="flex min-h-[44px] items-center px-4 text-sm text-muted-foreground underline underline-offset-4 hover:text-primary"
        >
          {choices.organizerRequest === "pending" ? "Organizer request waiting" : "Request organizer access"}
        </Link>
      )}
    </div>
  );
}
