"use client";

import { useState } from "react";

export function CopyLinkButton({ url }: { url: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  return (
    <>
      <button type="button" onClick={() => void copy()} className="bh-btn-secondary border border-border">
        {state === "copied" ? "Link copied" : "Copy link"}
      </button>
      <span role="status" className={state === "failed" ? "basis-full break-all text-sm text-text-body" : "sr-only"}>
        {state === "copied" && "Link copied"}
        {state === "failed" && `Could not copy. The link is ${url}`}
      </span>
    </>
  );
}
