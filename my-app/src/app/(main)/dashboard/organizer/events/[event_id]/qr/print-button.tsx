"use client";

import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex min-h-11 items-center gap-1.5 px-4 rounded-lg border border-border text-xs font-medium text-primary hover:bg-surface-hover transition-all"
    >
      <Printer className="w-3.5 h-3.5" aria-hidden />
      Print
    </button>
  );
}
