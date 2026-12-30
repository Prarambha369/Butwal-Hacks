-- 163_certificate_revocation_reason.sql
--
-- Record why a maintainer revoked a certificate. Nullable: NULL for issued
-- certificates and while a revoked certificate has no stored reason.
--
-- Read only by the maintainer Trust Override page. Nothing public, no PDF and
-- no holder-facing surface selects this column. Table access is already
-- service-role only (migration 116 enabled RLS with no anon/authenticated
-- policies and revoked all table privileges), and the REVOKE below restates
-- that so the new column cannot be read through the Supabase API even if a
-- policy were ever added.

ALTER TABLE public.certificates
  ADD COLUMN IF NOT EXISTS revocation_reason text;

COMMENT ON COLUMN public.certificates.revocation_reason IS
  'Maintainer-only reason for revoking a certificate (NULL when issued or cleared on reinstate).';

ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.certificates FROM anon, authenticated;
REVOKE SELECT (revocation_reason) ON public.certificates FROM anon, authenticated;
