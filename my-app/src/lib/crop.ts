export interface Size {
  w: number;
  h: number;
}

/** Part of the photo, in the photo's own pixels. */
export interface Rect extends Size {
  x: number;
  y: number;
}

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max));

/**
 * The part of the photo inside the frame. Zoom 1 is the largest frame-shaped
 * part that fits. The result always has the frame's shape and always lies
 * inside the photo, so a crop can never be stretched or show an empty edge.
 * The dialog draws and saves this same rectangle.
 */
export function cropRect(photo: Size, aspect: number, zoom: number, center: { x: number; y: number }): Rect {
  const w = Math.min(photo.w, photo.h * aspect) / zoom;
  const h = w / aspect;
  return {
    w,
    h,
    x: clamp(center.x - w / 2, 0, photo.w - w),
    y: clamp(center.y - h / 2, 0, photo.h - h),
  };
}

/** Four times closer, or for a large photo until 400 of its pixels fill the frame. */
export function maxZoom(photo: Size, aspect: number): number {
  return Math.max(4, Math.min(photo.w, photo.h * aspect) / 400);
}
