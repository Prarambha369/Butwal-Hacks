import * as React from "react"

import { cn } from "@/lib/utils"

// One quiet style for states and types: plain text, no pill.
const BASE = "inline-flex items-center text-xs font-semibold text-secondary";

function badgeVariants() {
  return BASE;
}

function Badge({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn(BASE, className)} {...props} />
}

export { Badge, badgeVariants }
