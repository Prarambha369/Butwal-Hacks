import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * Mr. Ballu — the Butwal Hacks mascot.
 *
 * Mr. Ballu is a sloth bear, the shaggy black bear rare in the forests around
 * Butwal, drawn in street ink with a red "bh" hoodie. He ships as transparent
 * 384×384 WebP files in `/public/mascot/`. Every pose is available
 * through the `emotion` prop so a surface can express state (thinking, error,
 * success) instead of always showing the same face.
 *
 * Usage:
 *   <Ballu />                          // decorative, calm, 64px
 *   <Ballu emotion="think-loading" size={48} />
 *   <Ballu emotion="welcome" alt="Mr. Ballu waving hello" />
 *
 * Accessibility: decorative by default (`alt=""`, `aria-hidden`). Pass a real
 * `alt` only when the mascot carries meaning the surrounding copy does not.
 */

/** The shipped poses, named after the state they express. */
export type BalluEmotion =
  | "calm-neutral"
  | "happy-excited"
  | "thinking-puzzled"
  | "confused-frustrated"
  | "celebrating-proud"
  | "welcome"
  | "explain"
  | "think-loading"
  | "error-calm"
  | "success"
  /** Mr. Ballu waving the "bh" flag — brand/rally moments. */
  | "flag"
  /** The logo treatment used by the AI assistant launcher. */
  | "ai-logo"
  | "waving"
  | "pointing"
  | "festive"
  | "reading"
  | "question"
  | "tablet"
  | "cookies"
  | "arms-up"
  | "celebrating-arms-up"
  | "sitting"
  | "standing"
  | "confused-x";

/** Source map. Several poses share one drawing in `/public/mascot/`. */
export const BALLU_POSES: Record<BalluEmotion, string> = {
  "calm-neutral": "/mascot/hoodie-standing.webp",
  "happy-excited": "/mascot/hoodie-arms-up.webp",
  "thinking-puzzled": "/mascot/hoodie-thinking.webp",
  "confused-frustrated": "/mascot/hoodie-confused.webp",
  "celebrating-proud": "/mascot/hoodie-jump.webp",
  welcome: "/mascot/hoodie-wave.webp",
  explain: "/mascot/hoodie-pointing.webp",
  "think-loading": "/mascot/hoodie-laptop.webp",
  "error-calm": "/mascot/hoodie-confused.webp",
  success: "/mascot/hoodie-jump.webp",
  flag: "/mascot/hoodie-flag.webp",
  "ai-logo": "/mascot/hoodie-avatar.webp",
  waving: "/mascot/hoodie-wave.webp",
  pointing: "/mascot/hoodie-pointing.webp",
  festive: "/mascot/hoodie-festive.webp",
  reading: "/mascot/hoodie-reading.webp",
  question: "/mascot/hoodie-thinking.webp",
  tablet: "/mascot/hoodie-laptop.webp",
  cookies: "/mascot/hoodie-cookies.webp",
  "arms-up": "/mascot/hoodie-arms-up.webp",
  "celebrating-arms-up": "/mascot/hoodie-arms-up.webp",
  sitting: "/mascot/hoodie-sitting.webp",
  standing: "/mascot/hoodie-standing.webp",
  "confused-x": "/mascot/hoodie-confused.webp",
};

export interface BalluProps {
  /** Which pose to show. Defaults to `calm-neutral`. */
  emotion?: BalluEmotion;
  /** Rendered size in px (square). The source is 384×384 so it stays crisp. */
  size?: number;
  /** Accessible alt text. Empty string (decorative) by default. */
  alt?: string;
  /** Eager-load for above-the-fold placements (hero, FAB). */
  priority?: boolean;
  /**
   * Gently bob the mascot. Respects `prefers-reduced-motion` via the
   * `animate-bh-float` utility in globals.css.
   */
  float?: boolean;
  /** Hover pop for interactive placements (buttons, FABs). */
  popOnHover?: boolean;
  className?: string;
}

const SIZE_PRESETS = {
  xs: 20,
  sm: 32,
  md: 48,
  lg: 64,
  xl: 96,
} as const;

export function Ballu({
  emotion = "calm-neutral",
  size = 64,
  alt = "",
  priority = false,
  float = false,
  popOnHover = false,
  className,
}: BalluProps) {
  return (
    <span
      // The wrapper is a layout box only — it carries the fixed pixel size so
      // next/image has explicit dimensions (CLS guard) and inherits hover/float
      // behaviour without touching the image element itself.
      className={cn(
        "pointer-events-none relative inline-block shrink-0 select-none",
        float && "animate-bh-float",
        popOnHover && "bh-wiggle-hover",
        className,
      )}
      style={{ width: size, height: size }}
      aria-hidden={alt === "" ? true : undefined}
    >
      <Image
        src={BALLU_POSES[emotion]}
        alt={alt}
        width={size}
        height={size}
        priority={priority}
        draggable={false}
        sizes={`${size}px`}
        className="h-full w-full object-contain"
      />
    </span>
  );
}

export { SIZE_PRESETS as BALLU_SIZE_PRESETS };
