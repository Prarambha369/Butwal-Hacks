import LegalSupportLink from "@/components/legal-support-link";

/**
 * The status notice that sits above every policy page.
 *
 * Says who prepared the published policies and that each page carries its own
 * version date. Documents still under review are not published at all (see
 * `policy-registry.ts`), so this notice no longer calls the pages drafts.
 */
export default function PolicyStatusNotice() {
  return (
    <aside
      className="mb-8 rounded-lg border border-primary-red/30 bg-primary-red/5 p-4 text-sm text-secondary"
      aria-label="Policy status"
    >
      <p className="font-semibold text-primary">About these policies</p>
      <p className="mt-2">
        Looked after by the Butwal Hacks legal team, with legal support from <LegalSupportLink />. They
        are based on open templates. We update them when our practices change, and the date on
        each page shows the current version. Some of our other policies are still being reviewed
        and are not yet published.
      </p>
    </aside>
  );
}
