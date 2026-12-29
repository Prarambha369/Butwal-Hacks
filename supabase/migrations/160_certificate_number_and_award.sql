-- 160_certificate_number_and_award.sql
--
-- Add human-readable verification numbers and HackDay certificate metadata to
-- public.certificates without changing existing rows or access rules.
--
--   certificate_number: nullable, unique, format BH-<EVENTCODE>-<6 chars>
--     where the 6-char suffix uses an alphabet without 0, O, 1, I, L, U so
--     printed IDs cannot be misread when typed into /verify/<number>.
--   award:     nullable free text (e.g. '1st Prize', 'Best Use of Gemini API').
--              NULL/blank renders as a participation certificate.
--   team_name: nullable team display name printed beside the recipient's name.
--   design:    nullable fixed-layout identifier ('hackday-2026' or NULL).
--              NULL keeps the existing template/fallback PDF renderer.

ALTER TABLE public.certificates
  ADD COLUMN IF NOT EXISTS certificate_number text,
  ADD COLUMN IF NOT EXISTS award text,
  ADD COLUMN IF NOT EXISTS team_name text,
  ADD COLUMN IF NOT EXISTS design text;

CREATE UNIQUE INDEX IF NOT EXISTS certificates_certificate_number_uniq
  ON public.certificates (certificate_number);

ALTER TABLE public.certificates
  DROP CONSTRAINT IF EXISTS certificates_certificate_number_format_check;

ALTER TABLE public.certificates
  ADD CONSTRAINT certificates_certificate_number_format_check
  CHECK (
    certificate_number IS NULL
    OR certificate_number ~ '^BH-[A-Z0-9]{2,12}-[A-HJ-KM-NP-TV-Z2-9]{6}$'
  ) NOT VALID;

ALTER TABLE public.certificates
  VALIDATE CONSTRAINT certificates_certificate_number_format_check;

ALTER TABLE public.certificates
  DROP CONSTRAINT IF EXISTS certificates_design_check;

ALTER TABLE public.certificates
  ADD CONSTRAINT certificates_design_check
  CHECK (design IS NULL OR design IN ('hackday-2026')) NOT VALID;

ALTER TABLE public.certificates
  VALIDATE CONSTRAINT certificates_design_check;

COMMENT ON COLUMN public.certificates.certificate_number IS
  'Human-readable unique certificate ID (BH-<EVENTCODE>-<6 chars>, alphabet omits 0/O/1/I/L/U).';
COMMENT ON COLUMN public.certificates.award IS
  'Award title for achievement certificates; NULL for participation certificates.';
COMMENT ON COLUMN public.certificates.team_name IS
  'Team name printed on fixed-design certificates.';
COMMENT ON COLUMN public.certificates.design IS
  'Fixed PDF renderer key (hackday-2026), or NULL to use the event template.';
