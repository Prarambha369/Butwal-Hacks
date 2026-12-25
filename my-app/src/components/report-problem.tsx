"use client";

import { useId, useRef, useState } from "react";
import { sendReport } from "@/lib/report-problem";
import { cn } from "@/lib/utils";

const FIELD =
  "w-full rounded-lg border border-border bg-background px-3 py-2 text-base text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-red";

export function ReportProblemForm() {
  const id = useId();
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const message = String(form.get("message") ?? "").trim();
    if (message.length < 3) {
      setError("Please say what went wrong.");
      return;
    }
    setError("");
    setState("sending");
    const result = await sendReport({
      kind: "report",
      message,
      email: String(form.get("email") ?? "").trim(),
      website: String(form.get("website") ?? ""),
    });
    if (result.ok) setState("sent");
    else {
      setError(result.error);
      setState("idle");
    }
  }

  return (
    <div className="text-left">
      <p role="status" className="text-sm text-primary">
        {state === "sent" ? "Sent. Thank you for telling us." : ""}
      </p>
      {state !== "sent" && (
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1">
            <label htmlFor={`${id}-message`} className="block text-sm font-semibold text-primary">
              What went wrong?
            </label>
            <textarea
              id={`${id}-message`}
              name="message"
              required
              rows={4}
              maxLength={2000}
              aria-describedby={error ? `${id}-error` : undefined}
              className={FIELD}
            />
          </div>
          <div className="space-y-1">
            <label htmlFor={`${id}-email`} className="block text-sm font-semibold text-primary">
              Email <span className="font-normal text-muted-foreground">(optional, only if you want an answer)</span>
            </label>
            <input id={`${id}-email`} name="email" type="email" autoComplete="email" maxLength={254} className={FIELD} />
          </div>
          <div aria-hidden="true" className="absolute -left-[9999px]">
            <input name="website" type="text" tabIndex={-1} autoComplete="off" />
          </div>
          {error && (
            <p id={`${id}-error`} role="alert" className="text-sm font-semibold text-primary-red">
              {error}
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            We also send this page&apos;s address, your browser, screen size and the time.
          </p>
          <button
            type="submit"
            disabled={state === "sending"}
            className="min-h-[44px] w-full rounded-lg bg-bh-red-action px-4 text-sm font-bold text-white hover:bg-deep-red focus-visible:ring-2 focus-visible:ring-primary-red focus-visible:ring-offset-2 disabled:opacity-60"
          >
            {state === "sending" ? "Sending..." : "Send report"}
          </button>
        </form>
      )}
    </div>
  );
}

/** A plain text link that opens the form over the current page. */
export function ReportProblemLink({ label = "Report a problem", className }: { label?: string; className?: string }) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
        }}
        className={cn("inline-flex min-h-[44px] items-center text-sm underline underline-offset-4 hover:text-primary-red", className)}
      >
        {label}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={`${id}-title`}
        onClose={() => setOpen(false)}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[min(28rem,calc(100vw-2rem))] overflow-y-auto rounded-xl border border-border bg-surface p-5 text-left text-primary backdrop:bg-black/60"
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id={`${id}-title`} className="text-lg font-bold">Report a problem</h2>
          <button type="button" onClick={() => dialog.current?.close()} className="min-h-[44px] text-sm underline underline-offset-4">
            Close
          </button>
        </div>
        {open && <ReportProblemForm />}
      </dialog>
    </>
  );
}
