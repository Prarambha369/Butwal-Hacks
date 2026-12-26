"use client";

import { useState } from "react";
import Image from "next/image";
import { cloudinaryUrl, cn, getInitials } from "@/lib/utils";

/**
 * A person's picture, or their initials when there is none or it does not load.
 *
 * Fills its parent; pass a size class otherwise. The picture comes straight
 * from its host (Cloudinary resizes its own), so it uses no Vercel image
 * quota and behaves the same on the static site.
 */
export function PersonAvatar({
  src,
  name,
  size,
  alt = "",
  className,
  initialsClassName,
}: {
  src: string | null | undefined;
  name: string | null | undefined;
  /** Shown width in CSS pixels. */
  size: number;
  /** Leave empty when the name is written next to the picture. */
  alt?: string;
  className?: string;
  initialsClassName?: string;
}) {
  // The address that failed, not a flag: a new photo then gets its own try.
  const [failed, setFailed] = useState<string | null>(null);

  if (!src || src === failed) {
    return (
      <span
        role={alt ? "img" : undefined}
        aria-label={alt || undefined}
        aria-hidden={alt ? undefined : true}
        className={cn(
          "flex h-full w-full items-center justify-center rounded-full bg-surface-hover text-xs font-bold text-muted-foreground",
          className,
          initialsClassName,
        )}
      >
        {getInitials(name)}
      </span>
    );
  }

  return (
    <Image
      src={cloudinaryUrl(src, size * 2)}
      alt={alt}
      width={size}
      height={size}
      unoptimized
      // Google answers some of its picture addresses with 403 when a referrer is sent.
      referrerPolicy="no-referrer"
      onError={() => setFailed(src)}
      className={cn("h-full w-full rounded-full object-cover", className)}
    />
  );
}
