"use client";

import { useEffect, useState } from "react";
import { appUrl } from "@/lib/app-origin";
import type { Directory } from "@/lib/members";

/** The public profiles, read when the page opens (see app/api/members/route.ts). */
export function useDirectory(): { directory: Directory | null; failed: boolean } {
  const [directory, setDirectory] = useState<Directory | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(appUrl("/api/members"))
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data: Directory) => active && setDirectory(data))
      .catch(() => active && setFailed(true));
    return () => { active = false; };
  }, []);

  return { directory, failed };
}
