import { describe, it, expect } from "vitest";
import { cropRect, maxZoom, type Size } from "../crop";

const PHOTOS: Record<string, Size> = {
  landscape: { w: 3000, h: 1500 },
  portrait: { w: 1500, h: 3000 },
  square: { w: 1600, h: 1600 },
  tiny: { w: 40, h: 30 },
  huge: { w: 9000, h: 6000 },
  strip: { w: 5000, h: 20 },
};
const middle = (p: Size) => ({ x: p.w / 2, y: p.h / 2 });

describe("cropRect", () => {
  it("starts a landscape photo on its middle square instead of squeezing the whole width", () => {
    expect(cropRect(PHOTOS.landscape, 1, 1, middle(PHOTOS.landscape))).toEqual({ x: 750, y: 0, w: 1500, h: 1500 });
  });

  it("starts a portrait cover image on a full-width 16:9 part", () => {
    const rect = cropRect(PHOTOS.portrait, 16 / 9, 1, middle(PHOTOS.portrait));
    expect(rect.w).toBe(1500);
    expect(rect.h).toBeCloseTo(843.75);
  });

  describe.each(Object.entries(PHOTOS))("%s photo", (_name, photo) => {
    it.each([1, 16 / 9])("keeps the frame's shape and stays inside the photo (aspect %f)", (aspect) => {
      for (const zoom of [1, 1.7, maxZoom(photo, aspect)]) {
        for (const center of [middle(photo), { x: -1e6, y: -1e6 }, { x: 1e6, y: 1e6 }, { x: 0, y: photo.h }]) {
          const rect = cropRect(photo, aspect, zoom, center);
          expect(rect.w / rect.h).toBeCloseTo(aspect);
          expect(rect.x).toBeGreaterThanOrEqual(0);
          expect(rect.y).toBeGreaterThanOrEqual(0);
          expect(rect.x + rect.w).toBeLessThanOrEqual(photo.w + 1e-6);
          expect(rect.y + rect.h).toBeLessThanOrEqual(photo.h + 1e-6);
        }
      }
    });
  });

  it("lets a very large photo zoom in further than a small one", () => {
    expect(maxZoom(PHOTOS.huge, 1)).toBe(15);
    expect(maxZoom(PHOTOS.tiny, 1)).toBe(4);
  });
});
