/** Where the legal-support credit links. Followed on purpose: it is a credit. */
export const LEGAL_SUPPORT_NAME = "Advocate Nagendra Basyal";
export const LEGAL_SUPPORT_URL = "https://nagendrabasyal.com.np";

/**
 * The name of the person who gives Butwal Hacks legal support, as a normal
 * followed link to their site. Opens in a new tab, so `rel="noopener"`; no
 * `nofollow`, because the credit is meant to count.
 */
export default function LegalSupportLink() {
  return (
    <a
      href={LEGAL_SUPPORT_URL}
      target="_blank"
      rel="noopener"
      className="text-primary-red underline hover:no-underline"
    >
      {LEGAL_SUPPORT_NAME}
    </a>
  );
}
