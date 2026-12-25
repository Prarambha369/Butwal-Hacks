"use client";

import { useEffect } from "react";
import { ReportProblemLink } from "@/components/report-problem";
import { reportCrash } from "@/lib/report-problem";

export default function CalendarError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => reportCrash(error), [error]);
  return (
    <div className="flex min-h-dvh items-center justify-center px-6 pt-16">
      <div className="max-w-md space-y-4 text-center">
        <h1 className="text-2xl font-bold text-primary">Something went wrong</h1>
        <button type="button" onClick={reset} className="min-h-[44px] font-semibold text-primary-red hover:underline">
          Try again
        </button>
        <div>
          <ReportProblemLink />
        </div>
      </div>
    </div>
  );
}
