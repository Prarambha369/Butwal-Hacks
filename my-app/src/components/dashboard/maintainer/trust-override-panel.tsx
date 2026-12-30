"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  XCircle,
  RotateCcw,
  Search,
  AlertTriangle,
  Loader2,
  X,
  UserCheck,
  Calendar,
  FileText,
} from "lucide-react";
import { toast } from "sonner";
import {
  revokeTrustMarker,
  reinstateTrustMarker,
  revokeCertificate,
  reinstateCertificate,
} from "@/lib/actions/admin";
import { formatDualDate } from "@/lib/nepali-date";
import type { TrustMarker } from "@/lib/supabase-types";
import { cn } from "@/lib/utils";

interface MarkerWithProfiles extends TrustMarker {
  holder_name?: string | null;
  holder_bh_id?: string | null;
  issuer_name?: string | null;
}

interface CertificateWithProfiles {
  id: string;
  certificate_number: string | null;
  award: string | null;
  team_name: string | null;
  issue_date: string;
  status: string | null;
  revocation_reason: string | null;
  created_at: string;
  holder_name?: string | null;
  holder_bh_id?: string | null;
  event_title?: string | null;
}

interface TrustOverridePanelProps {
  markers: MarkerWithProfiles[];
  certificates: CertificateWithProfiles[];
}

type SortKey = "newest" | "oldest" | "title" | "holder";
type TypeFilter = "all" | "marker" | "certificate";

type RowAction = "revoke" | "reinstate" | null;

type Row = {
  id: string;
  kind: "marker" | "certificate";
  title: string;
  description: string | null;
  typeLabel: string;
  statusLabel: string;
  active: boolean;
  revoked: boolean;
  action: RowAction;
  reason: string | null;
  holder_name: string | null;
  holder_bh_id: string | null;
  date: string;
  certificateNumber: string | null;
  award: string | null;
  eventTitle: string | null;
};

const CERTIFICATE_STATUS_LABELS: Record<string, string> = {
  issued: "Active",
  revoked: "Revoked",
  void: "Void",
  cancelled: "Cancelled",
  canceled: "Canceled",
};

function describeCertificateStatus(status: string | null): {
  statusLabel: string;
  active: boolean;
  revoked: boolean;
  action: RowAction;
} {
  // `status` is NOT NULL DEFAULT 'issued' in the table; treat a missing value
  // as issued so legacy rows stay actionable.
  const normalized = (status ?? "issued").trim().toLowerCase() || "issued";
  const active = !["revoked", "void", "cancelled", "canceled"].includes(normalized);
  return {
    statusLabel: CERTIFICATE_STATUS_LABELS[normalized] ?? (status?.trim() || "Unknown"),
    active,
    revoked: normalized === "revoked",
    // Only issued can be revoked, only revoked can be reinstated. Void and
    // other inactive statuses are terminal and show no button.
    action: normalized === "issued" ? "revoke" : normalized === "revoked" ? "reinstate" : null,
  };
}

function toRow(marker: MarkerWithProfiles): Row {
  return {
    id: marker.id,
    kind: "marker",
    title: marker.title,
    description: marker.description ?? null,
    typeLabel: marker.type.replace(/_/g, " "),
    statusLabel: marker.is_revoked ? "Revoked" : "Active",
    active: !marker.is_revoked,
    revoked: marker.is_revoked,
    action: marker.is_revoked ? "reinstate" : "revoke",
    reason: marker.revocation_reason ?? null,
    holder_name: marker.holder_name ?? null,
    holder_bh_id: marker.holder_bh_id ?? null,
    date: marker.created_at,
    certificateNumber: null,
    award: null,
    eventTitle: null,
  };
}

function toCertificateRow(cert: CertificateWithProfiles): Row {
  const status = describeCertificateStatus(cert.status);
  return {
    id: cert.id,
    kind: "certificate",
    title: cert.event_title ?? "Certificate",
    description: null,
    typeLabel: "Certificate",
    ...status,
    reason: cert.revocation_reason ?? null,
    holder_name: cert.holder_name ?? null,
    holder_bh_id: cert.holder_bh_id ?? null,
    date: cert.issue_date,
    certificateNumber: cert.certificate_number,
    award: cert.award,
    eventTitle: cert.event_title ?? null,
  };
}

export default function TrustOverridePanel({ markers, certificates }: TrustOverridePanelProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "revoked">("all");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [sortBy, setSortBy] = useState<SortKey>("newest");
  const [reinstating, setReinstating] = useState<string | null>(null);

  const [reinstateConfirm, setReinstateConfirm] = useState<Row | null>(null);

  // Revoke modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedRow, setSelectedRow] = useState<Row | null>(null);
  const [revokeReason, setRevokeReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const allRows: Row[] = [
    ...markers.map(toRow),
    ...certificates.map(toCertificateRow),
  ];

  // ── Filtering & sorting ────────────────────────────────────
  let filtered = [...allRows];

  // Type filter
  if (typeFilter === "marker") filtered = filtered.filter((r) => r.kind === "marker");
  if (typeFilter === "certificate") filtered = filtered.filter((r) => r.kind === "certificate");

  // Search
  if (search.trim()) {
    const term = search.toLowerCase();
    filtered = filtered.filter((r) => {
      if (r.kind === "marker") {
        const marker = markers.find((m) => m.id === r.id);
        return (
          r.title.toLowerCase().includes(term) ||
          r.holder_name?.toLowerCase().includes(term) ||
          r.holder_bh_id?.toLowerCase().includes(term) ||
          r.typeLabel.toLowerCase().includes(term) ||
          marker?.description?.toLowerCase().includes(term)
        );
      }
      return (
        r.title.toLowerCase().includes(term) ||
        r.holder_name?.toLowerCase().includes(term) ||
        r.holder_bh_id?.toLowerCase().includes(term) ||
        r.certificateNumber?.toLowerCase().includes(term) ||
        r.award?.toLowerCase().includes(term)
      );
    });
  }

  // Status filter
  if (statusFilter === "active") filtered = filtered.filter((r) => r.active);
  if (statusFilter === "revoked") filtered = filtered.filter((r) => r.revoked);

  // Sort
  filtered.sort((a, b) => {
    const aTime = new Date(a.date ?? 0).getTime();
    const bTime = new Date(b.date ?? 0).getTime();
    switch (sortBy) {
      case "newest":
        return bTime - aTime;
      case "oldest":
        return aTime - bTime;
      case "title":
        return a.title.localeCompare(b.title);
      case "holder":
        return (a.holder_name || "").localeCompare(b.holder_name || "");
      default:
        return 0;
    }
  });

  // ── Actions ────────────────────────────────────────────────
  const openRevokeModal = (row: Row) => {
    setSelectedRow(row);
    setRevokeReason("");
    setModalOpen(true);
  };

  const handleRevoke = async () => {
    if (!selectedRow || revokeReason.trim().length < 5) return;
    setSubmitting(true);
    try {
      const result =
        selectedRow.kind === "marker"
          ? await revokeTrustMarker(selectedRow.id, revokeReason)
          : await revokeCertificate(selectedRow.id, revokeReason);
      if (result.success) {
        toast.success(
          selectedRow.kind === "marker"
            ? "Trust marker revoked"
            : "Certificate revoked",
        );
        setModalOpen(false);
        router.refresh();
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to revoke");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReinstate = async (row: Row) => {
    setReinstating(row.id);
    setReinstateConfirm(null);
    try {
      const result =
        row.kind === "marker"
          ? await reinstateTrustMarker(row.id)
          : await reinstateCertificate(row.id);
      if (result.success) {
        toast.success(
          row.kind === "marker"
            ? "Trust marker reinstated"
            : "Certificate reinstated",
        );
        router.refresh();
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to reinstate");
    } finally {
      setReinstating(null);
    }
  };

  const stats = {
    total: allRows.length,
    active: allRows.filter((r) => r.active).length,
    revoked: allRows.filter((r) => r.revoked).length,
  };

  // ── Render ─────────────────────────────────────────────────
  return (
    <div className="space-y-5">
      {/* Stats bar */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bh-card p-4 text-center">
          <p className="text-2xl font-bold text-primary">{stats.total}</p>
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mt-0.5">
            Total
          </p>
        </div>
        <div className="bh-card p-4 text-center">
          <p className="text-2xl font-bold text-status-green">{stats.active}</p>
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mt-0.5">
            Active
          </p>
        </div>
        <div className="bh-card p-4 text-center">
          <p className="text-2xl font-bold text-primary-red">{stats.revoked}</p>
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mt-0.5">
            Revoked
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 min-w-0 sm:min-w-[260px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, BH-ID, or cert #"
            className="bh-input pl-9"
            aria-label="Search trust markers and certificates"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as TypeFilter)}
          className="bh-select sm:w-[170px]"
          aria-label="Filter by type"
        >
          <option value="all">All Types</option>
          <option value="marker">Markers</option>
          <option value="certificate">Certificates</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          className="bh-select sm:w-[170px]"
          aria-label="Filter by status"
        >
          <option value="all">All Status</option>
          <option value="active">Active Only</option>
          <option value="revoked">Revoked Only</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortKey)}
          className="bh-select sm:w-[170px]"
          aria-label="Sort results"
        >
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
          <option value="title">By Title</option>
          <option value="holder">By Holder</option>
        </select>
      </div>

      {/* Row list */}
      {filtered.length === 0 ? (
        <div className="bh-card p-12 text-center">
          <p className="text-sm font-bold text-primary">No trust markers or certificates found</p>
          <p className="text-xs text-muted-foreground mt-1">
            {search
              ? "Try a different search term or filter"
              : "No markers or certificates have been issued yet"}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((row) => (
            <div
              key={`${row.kind}-${row.id}`}
              className={cn(
                "bh-card p-5 transition-all",
                row.revoked
                  ? "border-bh-red-500/20"
                  : "border-border hover:border-border/80"
              )}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                {/* Left: row info */}
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 text-xs font-bold",
                        row.revoked
                          ? "text-primary-red line-through"
                          : row.active
                            ? "text-status-green"
                            : "text-muted-foreground"
                      )}
                    >
                      <span
                        className={cn(
                          "w-1.5 h-1.5 rounded-full",
                          row.revoked
                            ? "bg-bh-red-500"
                            : row.active
                              ? "bg-status-green"
                              : "bg-muted-foreground"
                        )}
                      />
                      {row.statusLabel}
                    </span>
                    <span className="text-xs font-mono text-muted-foreground">
                      {row.typeLabel}
                    </span>
                  </div>

                  <h3
                    className={cn(
                      "text-base font-bold break-words",
                      row.revoked
                        ? "text-muted-foreground line-through"
                        : row.active
                          ? "text-primary"
                          : "text-muted-foreground"
                    )}
                  >
                    {row.title}
                  </h3>

                  {row.kind === "certificate" && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      {row.certificateNumber && (
                        <span className="font-mono">{row.certificateNumber}</span>
                      )}
                      {row.award && (
                        <span className="font-semibold text-primary">{row.award}</span>
                      )}
                    </div>
                  )}

                  {row.description && (
                    <p className="text-xs text-muted-foreground line-clamp-2">
                      {row.description}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                    {row.holder_name ? (
                      <span className="flex items-center gap-1">
                        <UserCheck className="w-3 h-3" />
                        {row.holder_name}
                        {row.holder_bh_id && (
                          <span className="font-mono">
                            · {row.holder_bh_id}
                          </span>
                        )}
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 italic">
                        <UserCheck className="w-3 h-3" />
                        {row.kind === "certificate" ? "Unclaimed profile" : "Unclaimed / Ghost"}
                      </span>
                    )}
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {formatDualDate(new Date(row.date))}
                    </span>
                    {row.revoked && row.reason && (
                      <span className="flex items-center gap-1 text-primary-red/70">
                        <AlertTriangle className="w-3 h-3" />
                        {row.reason}
                      </span>
                    )}
                  </div>
                </div>

                {/* Right: actions — only issued can be revoked, only revoked can
                    be reinstated; void and other inactive rows have no button. */}
                {row.action && (
                  <div className="flex items-center gap-2 shrink-0">
                    {row.action === "reinstate" ? (
                      <button
                        onClick={() => setReinstateConfirm(row)}
                        disabled={reinstating === row.id}
                        className={cn(
                          "inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition-all border",
                          "bg-surface-hover border-status-green/30 text-status-green hover:bg-status-green/10 disabled:opacity-50"
                        )}
                        title={
                          row.kind === "marker"
                            ? "Reinstate this trust marker"
                            : "Reinstate this certificate"
                        }
                      >
                        {reinstating === row.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <RotateCcw className="w-3.5 h-3.5" />
                        )}
                        Reinstate
                      </button>
                    ) : (
                      <button
                        onClick={() => openRevokeModal(row)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition-all border bg-surface-hover border-primary-red/30 text-primary-red hover:bg-primary-red/10"
                        title={
                          row.kind === "marker"
                            ? "Revoke this trust marker"
                            : "Revoke this certificate"
                        }
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Revoke
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Reinstate confirmation modal */}
      {reinstateConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setReinstateConfirm(null)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={
              reinstateConfirm.kind === "marker"
                ? "Reinstate marker"
                : "Reinstate certificate"
            }
            className="relative max-h-[90dvh] w-full max-w-sm overflow-y-auto bg-background border border-status-green/30 rounded-lg p-4 sm:p-6 space-y-4 shadow-lg"
          >
            <div className="flex items-center gap-3">
              <div>
                <h3 className="text-lg font-bold text-primary">
                  {reinstateConfirm.kind === "marker"
                    ? "Reinstate Marker"
                    : "Reinstate Certificate"}
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {reinstateConfirm.kind === "marker"
                    ? "This will restore the trust marker to active status."
                    : "This will restore the certificate to active status."}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-3">
              <button
                onClick={() => setReinstateConfirm(null)}
                className="px-4 py-2.5 rounded-lg bg-surface-hover hover:bg-border text-muted-foreground text-sm font-medium transition-all"
              >
                Cancel
              </button>
              <button
                onClick={() => handleReinstate(reinstateConfirm)}
                disabled={reinstating === reinstateConfirm.id}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-status-green text-white text-sm font-bold transition-all hover:opacity-80 disabled:opacity-50"
              >
                {reinstating === reinstateConfirm.id ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <RotateCcw className="w-4 h-4" />
                )}
                Confirm Reinstate
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Revoke confirmation modal */}
      {modalOpen && selectedRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setModalOpen(false)}
          />

          {/* Modal */}
          <div
            role="dialog"
            aria-modal="true"
            aria-label={
              selectedRow.kind === "marker"
                ? "Revoke trust marker"
                : "Revoke certificate"
            }
            className="relative max-h-[90dvh] w-full max-w-lg overflow-y-auto bg-background border border-primary-red/30 rounded-lg p-4 sm:p-6 space-y-5 shadow-lg"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div>
                  <h3 className="text-lg font-bold text-primary">
                    {selectedRow.kind === "marker"
                      ? "Revoke Trust Marker"
                      : "Revoke Certificate"}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    This action is reversible — you can reinstate later.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                aria-label="Close"
                className="p-1.5 rounded-lg hover:bg-surface-hover text-muted-foreground hover:text-primary transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Row preview */}
            <div className="bg-surface-hover rounded-lg p-4 border border-border space-y-1">
              <p className="text-sm font-bold text-primary break-words">{selectedRow.title}</p>
              {selectedRow.kind === "certificate" && selectedRow.certificateNumber && (
                <p className="text-xs font-mono text-muted-foreground">
                  {selectedRow.certificateNumber}
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                {selectedRow.holder_name || "Unclaimed / Ghost"}
                {selectedRow.holder_bh_id && ` · ${selectedRow.holder_bh_id}`}
              </p>
              {selectedRow.description && (
                <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                  {selectedRow.description}
                </p>
              )}
            </div>

            {/* Reason input */}
            <div className="space-y-2">
              <label className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                <FileText className="w-3 h-3" /> Revocation Reason
              </label>
              <textarea
                value={revokeReason}
                onChange={(e) => setRevokeReason(e.target.value)}
                rows={3}
                placeholder="Explain why this is being revoked (required, min 5 chars)..."
                className="bh-textarea"
                autoFocus
              />
              <p className="text-[10px] text-muted-foreground text-right">
                {revokeReason.length}/500
              </p>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center justify-end gap-3">
              <button
                onClick={() => setModalOpen(false)}
                className="px-4 py-2.5 rounded-lg bg-surface-hover hover:bg-border text-muted-foreground text-sm font-medium transition-all"
              >
                Cancel
              </button>
              <button
                onClick={handleRevoke}
                disabled={revokeReason.trim().length < 5 || submitting}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-bh-red-action text-white text-sm font-bold transition-all hover:bg-deep-red disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <XCircle className="w-4 h-4" />
                )}
                {submitting ? "Revoking..." : "Confirm Revocation"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
