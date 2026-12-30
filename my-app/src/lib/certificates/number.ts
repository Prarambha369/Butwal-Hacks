import { randomInt } from "node:crypto";

/**
 * Human-readable certificate numbers: `BH-<EVENTCODE>-<6 chars>`.
 *
 * The 6-character suffix excludes 0, O, 1, I, L, U so a printed code typed
 * into `/verify/<number>` cannot be confused with look-alike characters.
 */

export const CERTIFICATE_NUMBER_ALPHABET = "ABCDEFGHJKMNPQRSTVWXYZ23456789";
export const CERTIFICATE_NUMBER_SUFFIX_LENGTH = 6;
export const CERTIFICATE_EVENT_CODE_PATTERN = /^[A-Z0-9]{2,12}$/;
export const CERTIFICATE_NUMBER_PATTERN = /^BH-[A-Z0-9]{2,12}-[A-HJ-KM-NP-TV-Z2-9]{6}$/;

export function normalizeCertificateNumber(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toUpperCase();
  return CERTIFICATE_NUMBER_PATTERN.test(normalized) ? normalized : null;
}

export function isCertificateNumber(value: string | null | undefined): boolean {
  return normalizeCertificateNumber(value) !== null;
}

export function generateCertificateNumber(eventCode: string): string {
  const code = eventCode.trim().toUpperCase();
  if (!CERTIFICATE_EVENT_CODE_PATTERN.test(code)) {
    throw new RangeError("eventCode must be 2 to 12 uppercase letters or digits");
  }
  let suffix = "";
  for (let i = 0; i < CERTIFICATE_NUMBER_SUFFIX_LENGTH; i++) {
    suffix += CERTIFICATE_NUMBER_ALPHABET[randomInt(0, CERTIFICATE_NUMBER_ALPHABET.length)];
  }
  return `BH-${code}-${suffix}`;
}

type DbLikeError = {
  code?: string | null;
  message?: string | null;
  details?: string | null;
};

function isCertificateNumberClash(error: DbLikeError | null | undefined): boolean {
  if (!error || error.code !== "23505") return false;
  const detail = `${error.message ?? ""} ${error.details ?? ""}`.toLowerCase();
  // A duplicate (event_id, profile_id) row will never clear by rotating the number.
  if (detail.includes("event_profile") && !detail.includes("certificate_number")) {
    return false;
  }
  return true;
}

export async function insertWithCertificateNumber<T>(
  eventCode: string,
  insert: (certificateNumber: string) => PromiseLike<{ data: T; error: DbLikeError | null }>,
  maxAttempts = 5,
): Promise<{ data: T; error: DbLikeError | null; certificateNumber: string; attempts: number }> {
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1) {
    throw new RangeError("maxAttempts must be a positive integer");
  }

  let lastResult: { data: T; error: DbLikeError | null; certificateNumber: string; attempts: number } | undefined;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const certificateNumber = generateCertificateNumber(eventCode);
    const result = await insert(certificateNumber);
    lastResult = { data: result.data, error: result.error, certificateNumber, attempts: attempt };
    if (!isCertificateNumberClash(result.error)) {
      return lastResult;
    }
  }
  return lastResult!;
}
