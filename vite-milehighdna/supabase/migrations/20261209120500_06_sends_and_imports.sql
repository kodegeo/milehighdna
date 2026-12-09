-- Step 6 of 10. Result email history, and the inbox queue for a later Gmail agent.
-- Nothing in this file sends email or reads a mailbox.

do $body$
declare
  cust_type text;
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

  if to_regclass('public.result_sends') is null then
    execute format($sql$
      create table public.result_sends (
        id uuid primary key default gen_random_uuid(),
        customer_id %1$s not null references public.customerdb(id) on delete restrict,
        document_id uuid not null references public.documents(id) on delete restrict,
        recipient_email text not null,
        link_expires_at timestamptz not null,
        sent_by uuid references auth.users(id),
        sent_at timestamptz not null default now(),
        status text not null check (status in ('sent', 'failed')),
        language text not null check (language in ('en', 'es'))
      )
    $sql$, cust_type);
  end if;

  if to_regclass('public.email_imports') is null then
    execute format($sql$
      create table public.email_imports (
        id uuid primary key default gen_random_uuid(),
        mailbox text not null default 'results@milehighdnatesting.com',
        gmail_message_id text not null unique,
        received_at timestamptz,
        attachment_names text[] not null default '{}',
        matched_customer_id %1$s references public.customerdb(id) on delete set null,
        status text not null default 'pending_review' check (status in ('pending_review', 'approved', 'rejected')),
        reviewed_by uuid references auth.users(id),
        reviewed_at timestamptz
      )
    $sql$, cust_type);
  end if;
end
$body$;

create index if not exists result_sends_customer_idx
  on public.result_sends (customer_id, sent_at desc);

create index if not exists email_imports_status_idx
  on public.email_imports (status, received_at desc);

-- Verification: both tables exist.
select to_regclass('public.result_sends') as result_sends,
       to_regclass('public.email_imports') as email_imports;
