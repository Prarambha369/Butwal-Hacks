import { nptDayParts } from "@/lib/nepali-date";

/**
 * Plain pre-filled "Add to LinkedIn" certification link.
 *
 * Uses LinkedIn's public add-certification form URL with query parameters only:
 * no LinkedIn SDK, login, API call, or tracking script.
 */

const LINKEDIN_ADD_URL = "https://www.linkedin.com/profile/add";
const ORGANIZATION_NAME = "Butwal Hacks";

export type LinkedInCertInput = {
  eventTitle: string;
  award?: string | null;
  issueDate: string;
  /** Certificate number when present, otherwise the certificate UUID. */
  certId: string;
  /** Public verification URL (`/verify/<certId>`). */
  verifyUrl: string;
};

export function buildLinkedInCertUrl(input: LinkedInCertInput): string | null {
  const eventTitle = input.eventTitle.trim();
  const certId = input.certId.trim();
  const verifyUrl = input.verifyUrl.trim();
  if (!eventTitle || !certId || !verifyUrl) return null;

  const parsed = new Date(input.issueDate);
  if (Number.isNaN(parsed.getTime())) return null;

  const { y, m } = nptDayParts(parsed);
  const award = input.award?.trim() ?? "";
  const name = award
    ? `${eventTitle}: ${award}`
    : `${eventTitle}: Certificate of Participation`;

  const params = new URLSearchParams({
    startTask: "CERTIFICATION_NAME",
    name,
    organizationName: ORGANIZATION_NAME,
    issueYear: String(y),
    issueMonth: String(m),
    certId,
    certUrl: verifyUrl,
  });

  return `${LINKEDIN_ADD_URL}?${params.toString()}`;
}
