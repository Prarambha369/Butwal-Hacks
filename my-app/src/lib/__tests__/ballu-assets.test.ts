import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { BALLU_POSES } from "@/components/mascot/ballu";

// The mascot ships as pre-converted WebP (no runtime image optimiser on the
// static site), so a pose pointing at a missing or oversized file would
// either 404 or quietly undo the conversion.
describe("Ballu pose assets", () => {
  for (const [pose, src] of Object.entries(BALLU_POSES)) {
    it(`${pose} resolves to a small WebP in public/`, () => {
      expect(src).toMatch(/^\/mascot\/[a-z0-9-]+\.webp$/);
      const file = path.join(process.cwd(), "public", src);
      expect(existsSync(file)).toBe(true);
      expect(statSync(file).size).toBeLessThan(60_000);
    });
  }
});
