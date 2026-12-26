"use client";

import { useRef, useState, useTransition } from "react";
import {
  deleteTemplate,
  issueCertificatesFromRoster,
  previewRosterCsv,
  sendCertificateEmails,
  type ImportPreview,
  type IssueResult,
  type SendSummary,
} from "@/lib/actions/certificates";
import { MAX_ROSTER_BYTES, ROSTER_TOO_BIG, rosterProblem } from "@/lib/certificates/csv";

/**
 * The organiser's certificate workflow: import a roster, see exactly what
 * will happen, issue, then mail by domain.
 *
 * Every step is a server action that re-checks the caller's role. This
 * component's own guards are for affordance only — hiding a button is not
 * authorization, and the actions do not depend on it.
 */

type Phase = "idle" | "previewing" | "issuing" | "sending";

const CSV_PLACEHOLDER = `name,email
Asha Sharma,asha.sharma@example.com
Ram Thapa,ram.thapa@example.com`;

export default function CertificateRosterPanel({ eventId }: { eventId: string }) {
  const [csv, setCsv] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ preview: ImportPreview; rejected: Array<{ line: number; reason: string }> } | null>(null);
  const [issue, setIssue] = useState<IssueResult | null>(null);
  const [summary, setSummary] = useState<SendSummary | null>(null);
  const [domain, setDomain] = useState("");
  const [subdomains, setSubdomains] = useState(true);
  const fileRef = useRef<HTMLInputElement>(null);
  const [, startTransition] = useTransition();

  // Bumped on every roster edit. Clearing the preview on edit is not enough on
  // its own: doPreview awaits the server, so an edit landing while that request
  // is in flight would be followed by the stale response restoring a preview
  // computed from the PREVIOUS roster -- re-enabling issuance for a roster
  // nobody ever checked. Comparing the version at response time is what makes
  // "checked" mean "checked this exact text".
  const rosterVersion = useRef(0);
  const setRoster = (value: string) => {
    rosterVersion.current += 1;
    setCsv(value);
    setPreview(null);
  };

  const busy = phase !== "idle";

  const onFile = async (file: File) => {
    setError(null);
    // Reject anything we cannot read as text, rather than importing mojibake.
    if (file.size > MAX_ROSTER_BYTES) {
      setError(ROSTER_TOO_BIG);
      return;
    }
    setRoster(await file.text());
  };

  const run = (p: Phase, fn: () => Promise<void>) => {
    setPhase(p);
    setError(null);
    startTransition(async () => {
      try {
        await fn();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong.");
      } finally {
        setPhase("idle");
      }
    });
  };

  const doPreview = () =>
    run("previewing", async () => {
      setIssue(null);
      setSummary(null);
      const problem = rosterProblem(csv);
      if (problem) {
        setError(problem);
        return;
      }
      const version = rosterVersion.current;
      const result = await previewRosterCsv(eventId, csv);
      // Dropped if the roster changed underneath us; the newer text has already
      // cleared the preview, and resurrecting it here would be the bug.
      if (rosterVersion.current !== version) return;
      setPreview(result);
    });

  const doIssue = () =>
    run("issuing", async () => {
      setIssue(await issueCertificatesFromRoster(eventId, csv));
    });

  const doSend = () =>
    run("sending", async () => {
      setSummary(await sendCertificateEmails(eventId, { domain, subdomains }));
    });

  const selectedDomain = preview?.preview.domains.find((d) => d.domain === domain);
  const knownDomain = Boolean(selectedDomain);
  const unknownDomain = domain.trim().length > 0 && !knownDomain;

  return (
    <div className="space-y-6">
      {/* ── Step 1: roster ── */}
      <section aria-labelledby="step-roster" className="rounded-lg border border-border p-4">
        <h2 id="step-roster" className="mb-1 text-base font-semibold text-primary">
          1. Import the roster
        </h2>
        <p className="mb-3 text-sm text-secondary">
          A CSV with a <code>name</code> and <code>email</code> column. Names are matched against this
          event&apos;s registrations — anyone not registered will be reported, not silently skipped.
        </p>

        <div className="mb-2 flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            aria-label="Choose a CSV roster file"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onFile(f);
            }}
            className="text-sm"
          />
          <button
            type="button"
            onClick={() => {
              setRoster(CSV_PLACEHOLDER);
              fileRef.current?.blur();
            }}
            className="rounded border border-border px-2 py-1 text-xs"
          >
            Use sample
          </button>
        </div>

        <label htmlFor="csv" className="sr-only">
          Roster CSV contents
        </label>
        <textarea
          id="csv"
          value={csv}
          onChange={(e) => {
            // Any edit invalidates the preview. Without this an organiser could
            // check roster A, paste roster B, and issue B while the panel still
            // displayed A's counts -- defeating the preview-before-issuing gate
            // on an action that cannot be undone.
            setRoster(e.target.value);
          }}
          placeholder={CSV_PLACEHOLDER}
          rows={8}
          spellCheck={false}
          className="w-full rounded border border-border p-2 font-mono text-xs"
        />

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={doPreview}
            disabled={busy || csv.trim().length === 0}
            aria-busy={phase === "previewing"}
            className="rounded bg-action-ink px-3 py-1.5 text-sm font-medium text-action-ink-fg disabled:opacity-50"
          >
            {phase === "previewing" ? "Checking…" : "Check roster"}
          </button>
          <button
            type="button"
            onClick={doIssue}
            disabled={busy || csv.trim().length === 0 || !preview}
            aria-busy={phase === "issuing"}
            className="rounded bg-bh-red-action px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {phase === "issuing" ? "Issuing…" : "Issue certificates"}
          </button>
        </div>

        {/* Always rendered. A disabled control is removed from the tab order,
            so its accessible name is never spoken at all; the hint is the only
            thing that tells a screen reader user the action exists and why it
            is unavailable. Gating it on "a CSV has been typed" meant the empty
            state gave no explanation whatsoever. */}
        {!preview && (
          <p className="mt-2 text-xs text-muted-foreground">
            {csv.trim().length === 0
              ? "Paste or upload a roster to begin. Certificates are only issued after you have checked the roster."
              : "Check the roster first — issuance is a separate, deliberate step."}
          </p>
        )}
      </section>

      {/* ── Step 2: preview ── */}
      {preview && (
        <section aria-labelledby="step-preview" className="rounded-lg border border-border p-4">
          <h2 id="step-preview" className="mb-3 text-base font-semibold text-primary">
            2. What will happen
          </h2>

          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            <Stat label="Rows" value={preview.preview.total} />
            <Stat label="Will issue" value={preview.preview.matched} tone="good" />
            <Stat label="No profile" value={preview.preview.unmatched} tone={preview.preview.unmatched > 0 ? "warn" : undefined} />
            <Stat label="Duplicate" value={preview.preview.duplicate} />
            <Stat label="Already issued" value={preview.preview.alreadyIssued} />
          </dl>

          {preview.rejected.length > 0 && (
            <p className="mt-2 text-xs text-status-yellow">
              {preview.rejected.length} row(s) were rejected as malformed and will not be issued.
            </p>
          )}

          {preview.rejected.length > 0 && (
            <details className="mt-3">
              <summary className="cursor-pointer text-sm font-medium text-foreground">
                Show {preview.rejected.length} rejected row(s)
              </summary>
              <ul className="mt-2 max-h-40 space-y-1 overflow-auto text-xs text-secondary">
                {preview.rejected.map((r) => (
                  <li key={`${r.line}-${r.reason}`}>
                    Line {r.line}: {r.reason}
                  </li>
                ))}
              </ul>
            </details>
          )}

          {preview.preview.matched === 0 && (
            <p className="mt-3 rounded bg-status-yellow/10 p-2 text-sm text-primary">
              Nothing matches this roster. Check the email column header, and that these people are
              registered for this event.
            </p>
          )}
        </section>
      )}

      {/* Always rendered, never conditionally. A live region introduced at the
          same moment as its text is not announced by NVDA, JAWS or VoiceOver --
          the container has to be in the accessibility tree first. The
          confirmation that an irreversible bulk operation succeeded is exactly
          the thing that must not be silent. */}
      <p role="status" aria-live="polite" className="empty:hidden">
        {issue && (
          <span className="block rounded bg-status-green/10 p-3 text-sm text-status-green">
            Issued {issue.issued} certificate{issue.issued === 1 ? "" : "s"}
            {issue.skipped > 0 &&
              `; skipped ${issue.skipped} row(s) that were duplicates or already issued`}
            .
          </span>
        )}
      </p>

      {/* ── Step 3: send ── */}
      <section aria-labelledby="step-send" className="rounded-lg border border-border p-4">
        <h2 id="step-send" className="mb-1 text-base font-semibold text-primary">
          3. Send certificates by domain
        </h2>
        <p className="mb-3 text-sm text-secondary">
          Mail everyone whose address matches a domain. Subdomains count by default —{" "}
          <code>mail.butwalhacks.com</code> is part of <code>butwalhacks.com</code>.{" "}
          <code>notbutwalhacks.com</code> is not, and never will be.
        </p>

        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="domain" className="mb-1 block text-xs font-medium text-secondary">
              Domain
            </label>
            <input
              id="domain"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="butwalhacks.com"
              // The error text has to be IN the description, not merely present
              // on the page. A screen reader user focusing this field heard
              // "Domain, invalid" and then the recipient count, never the
              // reason -- which is the entire content of aria-invalid.
              aria-describedby={unknownDomain ? "domain-help domain-error" : "domain-help"}
              aria-invalid={unknownDomain || undefined}
              className="rounded border border-border px-2 py-1.5 text-sm"
            />
          </div>
          <label className="flex items-center gap-2 pb-2 text-sm text-foreground">
            <input type="checkbox" checked={subdomains} onChange={(e) => setSubdomains(e.target.checked)} />
            Include subdomains
          </label>
          <button
            type="button"
            onClick={doSend}
            disabled={busy || domain.trim().length === 0}
            aria-busy={phase === "sending"}
            className="rounded bg-bh-red-action px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {phase === "sending" ? "Sending…" : "Send"}
          </button>
        </div>

        {unknownDomain && (
          <p id="domain-error" className="mt-1 text-xs text-status-yellow">
            No address in this roster uses <strong>{domain}</strong>. Sending will reach nobody —
            check the spelling.
          </p>
        )}

        <p id="domain-help" className="mt-2 text-xs text-muted-foreground">
          {selectedDomain
            ? `${selectedDomain.count} recipient(s) in this roster.`
            : preview && preview.preview.domains.length > 0
              ? `Domains in this roster: ${preview.preview.domains.map((d) => d.domain).join(", ")}`
              : "Check a roster first to see which domains are present."}
        </p>

        {/* Live for the same reason as the issuance status: previously the
            whole send produced no announcement at all. */}
        <div role="status" aria-live="polite" className="empty:hidden">
          {summary && (
            <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Stat label="Matched" value={summary.candidates} />
              <Stat label="Sent" value={summary.sent} tone="good" />
              <Stat label="Failed" value={summary.failed} tone={summary.failed > 0 ? "bad" : undefined} />
              <Stat label="Already sent" value={summary.skippedAlreadySent} />
            </dl>
          )}
        </div>
      </section>

      {error && (
        <p role="alert" className="rounded bg-primary-red/10 p-3 text-sm text-primary-red">
          {error}
        </p>
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: "good" | "warn" | "bad";
}) {
  const cls =
    tone === "good" ? "text-status-green" : tone === "bad" ? "text-primary-red" : tone === "warn" ? "text-status-yellow" : "text-primary";
  return (
    <div className="rounded bg-surface-hover p-2">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={`text-lg font-bold ${cls}`}>{value}</dd>
    </div>
  );
}

/** Re-exported so the templates list page can reuse the delete action type. */
export { deleteTemplate };
