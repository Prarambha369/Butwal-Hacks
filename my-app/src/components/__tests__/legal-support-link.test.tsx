import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

import LegalSupportLink, {
  LEGAL_SUPPORT_NAME,
  LEGAL_SUPPORT_URL,
} from "@/components/legal-support-link";
import PolicyStatusNotice from "@/components/policy-status-notice";
import PolicyMarkdown from "@/components/policy-markdown";
import LegalDocumentLayout from "@/components/legal-document-layout";
import { loadPolicy } from "@/lib/policy-content";

/**
 * The legal-support credit must be a real, followed link wherever the name
 * appears: the notices and the canonical Privacy Policy.
 */
const ANCHOR = /<a [^>]*href="https:\/\/nagendrabasyal\.com\.np"[^>]*>Advocate Nagendra Basyal<\/a>/;

function anchorTag(html: string): string {
  const match = ANCHOR.exec(html);
  expect(match, html).not.toBeNull();
  return match![0];
}

describe("legal support credit", () => {
  it("is a followed https link with the plain name as its text", () => {
    expect(LEGAL_SUPPORT_URL).toBe("https://nagendrabasyal.com.np");
    expect(LEGAL_SUPPORT_NAME).toBe("Advocate Nagendra Basyal");
    const tag = anchorTag(renderToStaticMarkup(<LegalSupportLink />));
    expect(tag).toContain('target="_blank"');
    expect(tag).toContain('rel="noopener"');
    expect(tag).not.toMatch(/nofollow|ugc|sponsored/);
  });

  it("is linked in the policy status notice", () => {
    anchorTag(renderToStaticMarkup(<PolicyStatusNotice />));
  });

  it("is linked in the Terms of Use and Cookie Notice summary layout", () => {
    const html = renderToStaticMarkup(
      <LegalDocumentLayout
        title="Terms of Use"
        summary="Summary"
        lastUpdated="1 December 2026"
        effectiveDate="1 December 2026"
        activePolicy="terms"
        sections={[]}
      />,
    );
    anchorTag(html);
  });

  it("is linked in the rendered Privacy Policy", () => {
    const policy = loadPolicy("privacy");
    expect(policy).not.toBeNull();
    const tag = anchorTag(renderToStaticMarkup(<PolicyMarkdown blocks={policy!.blocks} />));
    expect(tag).toContain("noopener");
    expect(tag).not.toMatch(/nofollow|ugc|sponsored/);
  });
});
