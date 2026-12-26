"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { ZoomIn, ZoomOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { cropRect, maxZoom, type Size } from "@/lib/crop";

/* eslint-disable @next/next/no-img-element -- a local file, and canvas.drawImage needs the element */

interface ImageCropDialogProps {
  file: File;
  /** Called with the cropped blob when user confirms */
  onConfirm: (croppedBlob: Blob) => void;
  /** Called when user cancels */
  onCancel: () => void;
  /** Aspect ratio for the crop box. Defaults to 16/9 for banners/covers. */
  aspectRatio?: number;
  /** Shows a round frame, for photos that are displayed round. The saved file keeps its corners. */
  round?: boolean;
}

const OUTPUT_WIDTH = 1200;
/** How far one arrow key press moves the photo, as a share of the frame. */
const KEY_STEP = 0.05;
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

export default function ImageCropDialog({ file, onConfirm, onCancel, aspectRatio = 16 / 9, round = false }: ImageCropDialogProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const drag = useRef<{ pointerId: number; x: number; y: number } | null>(null);

  const [src, setSrc] = useState("");
  const [photo, setPhoto] = useState<Size | null>(null);
  const [unreadable, setUnreadable] = useState(false);
  const [view, setView] = useState({ zoom: 1, x: 0, y: 0 });

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // A layout effect, because its cleanup runs while the dialog is still in the
  // page: only then does close() give focus back to the button that opened it.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  const rect = photo && cropRect(photo, aspectRatio, view.zoom, view);

  /** Moves the frame over the photo (in photo pixels) or zooms, never past the photo's edge. */
  const change = (next: { dx?: number; dy?: number; zoom?: number }) =>
    setView((prev) => {
      if (!photo) return prev;
      const zoom = Math.min(Math.max(next.zoom ?? prev.zoom, 1), maxZoom(photo, aspectRatio));
      const r = cropRect(photo, aspectRatio, zoom, { x: prev.x + (next.dx ?? 0), y: prev.y + (next.dy ?? 0) });
      return { zoom, x: r.x + r.w / 2, y: r.y + r.h / 2 };
    });

  const onPointerMove = (e: React.PointerEvent) => {
    const from = drag.current;
    const frameWidth = frameRef.current?.clientWidth;
    if (!from || from.pointerId !== e.pointerId || !rect || !frameWidth) return;
    const photoPixels = rect.w / frameWidth;
    change({ dx: (from.x - e.clientX) * photoPixels, dy: (from.y - e.clientY) * photoPixels });
    drag.current = { pointerId: e.pointerId, x: e.clientX, y: e.clientY };
  };

  const endDrag = () => {
    drag.current = null;
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const arrow = ARROWS[e.key];
    if (!arrow || !rect) return;
    e.preventDefault();
    // The photo follows the arrow, as it follows a finger, so the frame goes the other way.
    change({ dx: -arrow[0] * rect.w * KEY_STEP, dy: -arrow[1] * rect.h * KEY_STEP });
  };

  const handleConfirm = () => {
    if (!imgRef.current || !rect) return;
    const canvas = document.createElement("canvas");
    canvas.width = OUTPUT_WIDTH;
    canvas.height = Math.round(OUTPUT_WIDTH / aspectRatio);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(imgRef.current, rect.x, rect.y, rect.w, rect.h, 0, 0, canvas.width, canvas.height);
    // No dialog any more means it was cancelled while the file was being made.
    canvas.toBlob((blob) => blob && dialogRef.current && onConfirm(blob), file.type, 0.92);
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={onCancel} // Escape, or Back on Android
      className="m-auto w-[min(42rem,calc(100vw-2rem))] max-w-none overflow-x-hidden overflow-y-auto rounded-xl border border-border bg-surface text-primary shadow-lg backdrop:bg-black/60"
    >
      <h2 id={titleId} className="border-b border-border p-4 text-lg font-bold">
        {round ? "Adjust Profile Photo" : aspectRatio === 1 ? "Adjust Logo" : "Adjust Cover Image"}
      </h2>

      {unreadable ? (
        <p role="alert" className="p-6 text-sm text-secondary">
          This picture could not be opened. Choose a JPG, PNG or WebP file.
        </p>
      ) : (
        <div
          role="application"
          tabIndex={0}
          aria-label="Photo position. Drag the photo, or use the arrow keys to move it."
          onPointerDown={(e) => {
            if (drag.current) return; // a second finger must not make the photo jump
            drag.current = { pointerId: e.pointerId, x: e.clientX, y: e.clientY };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onKeyDown={onKeyDown}
          className="grid h-[min(50dvh,26rem)] min-h-48 cursor-grab touch-none select-none place-items-center overflow-hidden bg-black outline-none [container-type:size] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-red active:cursor-grabbing"
        >
          <div
            ref={frameRef}
            className="relative"
            style={{ aspectRatio, width: `min(100cqw - 2.5rem, (100cqh - 2.5rem) * ${aspectRatio})` }}
          >
            {src && (
              <img
                ref={imgRef}
                src={src}
                alt=""
                draggable={false}
                onLoad={(e) => {
                  const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
                  if (!w || !h) return setUnreadable(true);
                  setPhoto({ w, h });
                  setView({ zoom: 1, x: w / 2, y: h / 2 });
                }}
                onError={() => setUnreadable(true)}
                className={cn("absolute max-w-none", !rect && "invisible")}
                style={
                  rect && photo
                    ? {
                        width: `${(photo.w / rect.w) * 100}%`,
                        height: `${(photo.h / rect.h) * 100}%`,
                        left: `${(-rect.x / rect.w) * 100}%`,
                        top: `${(-rect.y / rect.h) * 100}%`,
                      }
                    : undefined
                }
              />
            )}
            {/* The frame's own shadow dims everything outside it, so the two always have the same shape. */}
            <div
              className={cn("pointer-events-none absolute inset-0 shadow-[0_0_0_100vmax_rgb(0_0_0/0.6)] ring-2 ring-white/80", round && "rounded-full")}
            />
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border p-4">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => change({ zoom: view.zoom / 1.2 })}
            aria-label="Zoom out"
            className="grid h-11 w-11 place-items-center rounded-lg text-secondary transition-colors hover:bg-surface-hover hover:text-primary"
          >
            <ZoomOut className="h-5 w-5" aria-hidden="true" />
          </button>
          <input
            type="range"
            aria-label="Zoom"
            aria-valuetext={`${Math.round(view.zoom * 100)}%`}
            min={1}
            max={photo ? maxZoom(photo, aspectRatio) : 4}
            step={0.01}
            value={view.zoom}
            onChange={(e) => change({ zoom: Number(e.target.value) })}
            onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} // Enter would submit the form behind the dialog
            className="h-11 w-32 cursor-pointer accent-bh-red-500"
          />
          <button
            type="button"
            onClick={() => change({ zoom: view.zoom * 1.2 })}
            aria-label="Zoom in"
            className="grid h-11 w-11 place-items-center rounded-lg text-secondary transition-colors hover:bg-surface-hover hover:text-primary"
          >
            <ZoomIn className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <button type="button" onClick={onCancel} className="bh-btn-ghost text-sm">
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={!rect || unreadable}
            className="bh-btn-primary text-sm disabled:opacity-50"
          >
            Apply &amp; Upload
          </button>
        </div>
      </div>
    </dialog>
  );
}
