import { cn } from "@/lib/utils";

/**
 * The KPI tile used across every dashboard overview.
 *
 * A label, a large value, and an optional trend line. No icon chip: the label
 * already says what the number is.
 */

export interface StatCardProps {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  /** Rendered under the value. Use for a trend, not a second metric. */
  trend?: React.ReactNode;
  href?: string;
  className?: string;
}

export function StatCard({
  label,
  value,
  hint,
  trend,
  href,
  className,
}: StatCardProps) {
  const body = (
    <>
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-4 font-mono text-3xl font-bold leading-none text-primary tabular-nums">
        {value}
      </p>
      {trend ? <div className="mt-2 text-xs text-secondary">{trend}</div> : null}
      {hint ? <div className="mt-1 text-xs text-text-muted">{hint}</div> : null}
    </>
  );

  const shell = cn(
    "block rounded-xl border border-border bg-surface p-5 transition-all duration-200",
    href && "hover:shadow-md hover:border-border/80 hover:bg-surface-hover",
    !href && "hover:shadow-sm hover:border-border/80",
    className,
  );

  if (!href) return <div className={shell}>{body}</div>;

  // Stretch the link over the tile so the whole surface is clickable, while
  // keeping the accessible name on the text rather than an empty anchor.
  return (
    <a href={href} className={cn(shell, "group relative")}>
      {body}
      <span className="absolute inset-0" aria-hidden="true" />
      <span className="sr-only">Open {label}</span>
    </a>
  );
}

/** Responsive stat row. Four across on desktop, two on tablet, one on mobile. */
export function StatGrid({
  children,
  className,
  cols = 4,
}: {
  children: React.ReactNode;
  className?: string;
  cols?: 3 | 4;
}) {
  return (
    <div
      className={cn(
        "grid gap-3",
        cols === 4
          ? "grid-cols-1 sm:grid-cols-2 xl:grid-cols-4"
          : "grid-cols-1 sm:grid-cols-3",
        className,
      )}
    >
      {children}
    </div>
  );
}
