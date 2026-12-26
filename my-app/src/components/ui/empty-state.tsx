"use client";

import { cn } from "@/lib/utils";
import Link from "next/link";
import { ArrowRight, X } from "lucide-react";
import { Ballu, type BalluEmotion } from "@/components/mascot/ballu";

interface EmptyStateAction {
  label: string;
  href?: string;
  onClick?: () => void;
  variant?: "primary" | "secondary";
}

export interface EmptyStateProps {
  title: string;
  description: string;
  actions?: EmptyStateAction[];
  hint?: string;
  className?: string;
  /** Shows Mr. Ballu above the title. */
  mascot?: BalluEmotion;
}

/**
 * EmptyState — a consistent empty state component for the Liquid Glass system.
 * Shows a title, description, and optional action buttons.
 * Used when a section has no content yet (no projects, no teams, etc.).
 *
 * Usage:
 * <EmptyState
 *   title="No projects yet"
 *   description="Submit your first project to start building your portfolio."
 *   actions={[{ label: "Create Project", href: "/dashboard/projects/new", variant: "primary" }]}
 * />
 */
export function EmptyState({
  title,
  description,
  actions,
  hint,
  className,
  mascot,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "bh-card p-12 text-center space-y-6",
        "motion-safe:animate-in motion-safe:fade-in motion-safe:duration-300",
        className
      )}
    >
      {mascot && (
        <div className="flex justify-center">
          <Ballu emotion={mascot} size={64} />
        </div>
      )}

      {/* Title & description */}
      <div className="space-y-2 max-w-md mx-auto">
        <h3 className="text-lg font-bold text-primary">{title}</h3>
        <p className="text-sm text-secondary leading-relaxed">{description}</p>
      </div>

      {/* Action buttons */}
      {actions && actions.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-3">
          {actions.map((action, i) =>
            action.href ? (
              <Link
                key={i}
                prefetch={false}
                href={action.href}
                className={cn(
                  "inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg text-sm font-bold transition-all duration-200",
                  action.variant === "primary"
                    ? "bg-bh-red-action text-white hover:bg-deep-red hover:shadow-[0_0_20px_rgba(254,0,0,0.2)]"
                    : "bg-surface-hover text-secondary hover:text-primary border border-border"
                )}
              >
                {action.label}
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            ) : (
              <button
                key={i}
                onClick={action.onClick}
                className={cn(
                  "inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg text-sm font-bold transition-all duration-200",
                  action.variant === "primary"
                    ? "bg-bh-red-action text-white hover:bg-deep-red"
                    : "bg-surface-hover text-secondary hover:text-primary border border-border"
                )}
              >
                {action.label}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )
          )}
        </div>
      )}

      {hint && <p className="text-xs text-secondary">{hint}</p>}
    </div>
  );
}

interface NoResultsStateProps {
  searchQuery: string;
  onClear: () => void;
  /** Optional Mr. Ballu pose above the message. */
  mascot?: BalluEmotion;
}

/**
 * NoResultsState — shown when search or filter returns zero results.
 * Displays the query and a button to clear filters.
 */
export function NoResultsState({ searchQuery, onClear, mascot }: NoResultsStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center space-y-4">
      {mascot && <Ballu emotion={mascot} size={48} />}
      <div className="space-y-1.5">
        <h3 className="text-lg font-bold text-primary">No results found</h3>
        <p className="text-sm text-secondary max-w-sm">
          We couldn&apos;t find anything for{' '}
          <span className="font-mono text-primary-red/80">&ldquo;{searchQuery}&rdquo;</span>
          . Try a different search term or category.
        </p>
      </div>
      <button
        onClick={onClear}
        className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg text-sm font-bold transition-all duration-200 bg-surface-hover text-secondary hover:text-primary border border-border"
      >
        Clear filters
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
