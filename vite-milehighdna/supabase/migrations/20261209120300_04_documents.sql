-- Step 4 of 10. Customer files index. Storage objects live in the customer-files bucket.
-- customer_id and participant_id use the same types as the existing tables.
-- Signed consent files cannot be replaced or soft-deleted. Other files are soft-deleted
-- by setting deleted_at. This script does not delete existing result files.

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

  if cust_type is null then
    raise exception 'public.customerdb.id was not found';
  end if;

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

  if part_type is null then
    raise exception 'public.participants.id was not found';
  end if;

  if to_regclass('public.documents') is null then
    execute format($sql$
      create table public.documents (
        id uuid primary key default gen_random_uuid(),
        customer_id %1$s not null references public.customerdb(id) on delete restrict,
        participant_id %2$s references public.participants(id) on delete set null,
        doc_type text not null check (doc_type in ('result', 'consent_signed', 'id_document', 'receipt', 'other')),
        storage_path text not null unique,
        original_filename text,
        mime_type text,
        byte_size bigint,
        sha256 text,
        version integer not null default 1 check (version >= 1),
        uploaded_by uuid references auth.users(id),
        uploaded_at timestamptz not null default now(),
        source text not null default 'manual' check (source in ('manual', 'email_import', 'generated')),
        visible_to_customer boolean not null default false,
        notes text,
        deleted_at timestamptz
      )
    $sql$, cust_type, part_type);
  end if;
end
$body$;

create index if not exists documents_customer_idx
  on public.documents (customer_id)
  where deleted_at is null;

create or replace function public.protect_signed_consent_document()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Documents are kept. Set deleted_at instead of deleting the row';
  end if;

  if old.doc_type = 'consent_signed' and (
    new.storage_path is distinct from old.storage_path
    or new.sha256 is distinct from old.sha256
    or new.version is distinct from old.version
    or new.doc_type is distinct from old.doc_type
    or new.customer_id is distinct from old.customer_id
    or new.deleted_at is not null
  ) then
    raise exception 'Signed consent documents are immutable';
  end if;

  return new;
end;
$$;

drop trigger if exists documents_protect_consent on public.documents;
create trigger documents_protect_consent
  before update or delete on public.documents
  for each row execute function public.protect_signed_consent_document();

-- Verification: table exists and customer_id type matches customerdb.id.
select
  c.column_name,
  c.data_type,
  c.udt_name
from information_schema.columns c
where c.table_schema = 'public'
  and c.table_name = 'documents'
  and c.column_name in ('customer_id', 'doc_type', 'visible_to_customer', 'deleted_at')
order by c.column_name;
