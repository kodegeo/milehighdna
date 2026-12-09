-- Step 13. Staff kiosk PIN and consent drafts.
-- Signed consents stay immutable. Only unsigned drafts can be removed.
-- This script does not delete signed forms and does not change customer rows.
-- Run the cleanup statement at the bottom yourself when you want old drafts removed.

alter table public.admin_users add column if not exists kiosk_pin_hash text;
alter table public.consent_forms add column if not exists draft_payload jsonb;

create or replace function public.protect_consent_form()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'DELETE' then
    if old.status = 'draft' then
      return old;
    end if;
    raise exception 'Signed consents cannot be deleted';
  end if;

  if old.status = 'voided' then
    raise exception 'Voided consents are immutable';
  end if;

  if old.status = 'signed' and (
    new.template_id is distinct from old.template_id
    or new.template_version is distinct from old.template_version
    or new.language is distinct from old.language
    or new.party_mode is distinct from old.party_mode
    or new.customer_id is distinct from old.customer_id
    or new.signed_at is distinct from old.signed_at
    or new.document_id is distinct from old.document_id
    or new.created_by is distinct from old.created_by
    or new.text_sha256 is distinct from old.text_sha256
    or new.draft_payload is distinct from old.draft_payload
    or new.status not in ('signed', 'voided')
  ) then
    raise exception 'Signed consents are immutable. Void this form and create a new one';
  end if;

  return new;
end;
$$;

-- Verification. The delete below is the 24-hour draft cleanup. It does not remove signed forms.
select column_name
from information_schema.columns
where table_schema = 'public'
  and (
    (table_name = 'admin_users' and column_name = 'kiosk_pin_hash')
    or (table_name = 'consent_forms' and column_name = 'draft_payload')
  )
order by table_name, column_name;

-- delete from public.consent_forms
-- where status = 'draft'
--   and created_at < now() - interval '24 hours';
