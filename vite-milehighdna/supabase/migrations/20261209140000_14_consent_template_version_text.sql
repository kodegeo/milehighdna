-- Step 14. Store consent template versions as text, for example 2026-09-06.
-- Existing whole-number versions become text. This does not change consent text or signatures.

alter table public.consent_forms
  alter column template_version type text using template_version::text;

-- Verification. Expect data_type = text.
select column_name, data_type
from information_schema.columns
where table_schema = 'public'
  and table_name = 'consent_forms'
  and column_name = 'template_version';
