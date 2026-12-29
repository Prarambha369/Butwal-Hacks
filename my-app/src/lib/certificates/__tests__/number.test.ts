import { describe, expect, it, vi } from "vitest";
import {
  CERTIFICATE_NUMBER_ALPHABET,
  CERTIFICATE_NUMBER_PATTERN,
  generateCertificateNumber,
  insertWithCertificateNumber,
  isCertificateNumber,
  normalizeCertificateNumber,
} from "@/lib/certificates/number";

describe("certificate numbers", () => {
  it("excludes ambiguous characters 0, O, 1, I, L, U from the alphabet", () => {
    for (const forbidden of ["0", "O", "1", "I", "L", "U"]) {
      expect(CERTIFICATE_NUMBER_ALPHABET).not.toContain(forbidden);
    }
    expect(CERTIFICATE_NUMBER_ALPHABET).toHaveLength(30);
  });

  it("generates BH-<EVENTCODE>-<6 chars> matching the database constraint pattern", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const num = generateCertificateNumber("hd26");
      expect(num).toMatch(CERTIFICATE_NUMBER_PATTERN);
      expect(num.startsWith("BH-HD26-")).toBe(true);
      expect(num.slice(8)).not.toMatch(/[0O1ILU]/);
      seen.add(num);
    }
    expect(seen.size).toBe(100);
  });

  it("rejects invalid event codes", () => {
    expect(() => generateCertificateNumber("A")).toThrow(RangeError);
    expect(() => generateCertificateNumber("HD-26")).toThrow(RangeError);
    expect(() => generateCertificateNumber("TOOLONGEVENTCODE")).toThrow(RangeError);
  });

  it("normalizes and validates numbers case-insensitively", () => {
    expect(normalizeCertificateNumber("bh-hd26-7k4qxm")).toBe("BH-HD26-7K4QXM");
    expect(normalizeCertificateNumber("  BH-HD26-7k4QxM  ")).toBe("BH-HD26-7K4QXM");
    expect(isCertificateNumber("bh-hd26-7k4qxm")).toBe(true);

    // Ambiguous characters and injection attempts are rejected.
    expect(normalizeCertificateNumber("BH-HD26-0O1ILU")).toBeNull();
    expect(normalizeCertificateNumber("BH-HD26-7K4QX")).toBeNull();
    expect(normalizeCertificateNumber("BH-HD26-7K4QXM,status.eq.issued")).toBeNull();
    expect(normalizeCertificateNumber("../../etc/passwd")).toBeNull();
    expect(isCertificateNumber("BH-HD26-000000")).toBe(false);
  });

  it("retries with a fresh number when Postgres reports a unique clash (23505)", async () => {
    const seen: string[] = [];
    const insert = vi.fn(async (certificateNumber: string) => {
      seen.push(certificateNumber);
      if (seen.length < 3) {
        return {
          data: null,
          error: {
            code: "23505",
            message: 'duplicate key value violates unique constraint "certificates_certificate_number_uniq"',
          },
        };
      }
      return { data: { id: "row-1", certificate_number: certificateNumber }, error: null };
    });

    const result = await insertWithCertificateNumber("HD26", insert);
    expect(result.error).toBeNull();
    expect(result.attempts).toBe(3);
    expect(insert).toHaveBeenCalledTimes(3);
    expect(result.certificateNumber).toBe(seen[2]);
  });

  it("stops retrying after maxAttempts or on a non-number unique violation", async () => {
    const clash = vi.fn(async () => ({ data: null, error: { code: "23505" } }));
    const exhausted = await insertWithCertificateNumber("HD26", clash, 2);
    expect(clash).toHaveBeenCalledTimes(2);
    expect(exhausted.attempts).toBe(2);
    expect(exhausted.error?.code).toBe("23505");

    const eventProfileClash = vi.fn(async () => ({
      data: null,
      error: {
        code: "23505",
        message: 'duplicate key value violates unique constraint "certificates_event_profile_uniq"',
      },
    }));
    await insertWithCertificateNumber("HD26", eventProfileClash, 5);
    expect(eventProfileClash).toHaveBeenCalledTimes(1);
  });
});
