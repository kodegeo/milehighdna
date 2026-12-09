-- Step 5 of 10. Consent forms and signatures.
-- A signed form cannot be edited. A correction inserts a new form and sets the old one to voided.
-- Signature rows cannot be updated or deleted.

do $body$
declare
  cust_type text;
  part_type text;
begin
  select pg_catalog.format_type(a.atttypid, a.atttypmod)
    into cust_type
  from pg_catalog.pg_attribute a
  join pg_catalog.pg_class c on c.oid = a.attrelid
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relname = 'customerdb'
    and a.attname = 'id'
    and a.attnum > 0
    and not a.attisdropped;

  select pg_catalog.format_type(a.atttypid, a.atttypmod)
    into part_type
  from pg_catalog.pg_attribute a
  join pg_catalog.pg_class c on c.oid = a.attrelid
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relname = 'participants'
    and a.attname = 'id'
    and a.attnum > 0
    and not a.attisdropped;

  if cust_type is null or part_type is null then
    raise exception 'customerdb.id or participants.id was not found';
  end if;

  if to_regclass('public.consent_forms') is null then
    execute format($sql$
      create table public.consent_forms (
        id uuid primary key default gen_random_uuid(),
        customer_id %1$s not null references public.customerdb(id) on delete restrict,
        template_id text not null,
        template_version integer not null,
        language text not null check (language in ('en', 'es')),
        party_mode text not null check (party_mode in ('single', 'multi')),
        status text not null default 'draft' check (status in ('draft', 'signed', 'voided')),
        created_by uuid references auth.users(id),
        created_at timestamptz not null default now(),
        signed_at timestamptz,
        document_id uuid references public.documents(id),
        text_sha256 text
      )
    $sql$, cust_type);
  end if;

  if to_regclass('public.consent_signatures') is null then
    execute format($sql$
      create table public.consent_signatures (
        id uuid primary key default gen_random_uuid(),
        consent_form_id uuid not null references public.consent_forms(id) on delete restrict,
        participant_id %1$s references public.participants(id) on delete set null,
        role text not null check (role in ('participant', 'guardian', 'collector')),
        printed_name text not null,
        date_of_birth date,
        biological_sex text,
        acknowledgments jsonb not null default '{}'::jsonb,
        signature_storage_path text,
        signed_at timestamptz not null default now(),
        ip_address text,
        user_agent text,
        subject_key text
      )
    $sql$, part_type);
  end if;
end
$body$;

create index if not exists consent_forms_customer_idx
  on public.consent_forms (customer_id, created_at desc);

create index if not exists consent_signatures_form_idx
  on public.consent_signatures (consent_form_id);

create or replace function public.protect_consent_form()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Consent forms cannot be deleted';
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
    or new.status not in ('signed', 'voided')
  ) then
    raise exception 'Signed consents are immutable. Void this form and create a new one';
  end if;

  return new;
end;
$$;

drop trigger if exists consent_forms_protect on public.consent_forms;
create trigger consent_forms_protect
  before update or delete on public.consent_forms
  for each row execute function public.protect_consent_form();

create or replace function public.protect_consent_signature()
returns trigger
language plpgsql
as $$
begin
  raise exception 'Consent signatures are immutable';
end;
$$;

drop trigger if exists consent_signatures_no_update on public.consent_signatures;
create trigger consent_signatures_no_update
  before update on public.consent_signatures
  for each row execute function public.protect_consent_signature();

drop trigger if exists consent_signatures_no_delete on public.consent_signatures;
create trigger consent_signatures_no_delete
  before delete on public.consent_signatures
  for each row execute function public.protect_consent_signature();

-- Verification: both tables and the guards exist.
select c.relname as table_name, t.tgname as trigger_name
from pg_trigger t
join pg_class c on c.oid = t.tgrelid
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in ('consent_forms', 'consent_signatures')
  and not t.tgisinternal
order by c.relname, t.tgname;
