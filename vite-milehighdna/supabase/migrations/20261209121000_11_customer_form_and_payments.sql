-- Step 11. Customer form fields, a test-record flag, and staff payment records.
-- Does not delete rows. Does not change access_code. Run this in the Supabase SQL editor.
-- Reports should use: where is_test = false

alter table public.customerdb add column if not exists participant_count integer;
alter table public.customerdb add column if not exists mailing_address text;
alter table public.customerdb add column if not exists is_test boolean not null default false;

do $$
begin
  if exists (
    select 1
    from public.customerdb
    where participant_count is not null
      and (participant_count < 1 or participant_count > 10)
  ) then
    raise notice 'participant_count has values outside 1-10; check constraint was not added';
  elsif not exists (
    select 1 from pg_constraint
    where conname = 'customerdb_participant_count_check'
      and conrelid = 'public.customerdb'::regclass
  ) then
    alter table public.customerdb
      add constraint customerdb_participant_count_check
      check (participant_count is null or (participant_count between 1 and 10));
  end if;
end $$;

do $$
begin
  if exists (
    select 1
    from public.customerdb
    where customer_code is not null and btrim(customer_code) <> ''
    group by upper(btrim(customer_code))
    having count(*) > 1
  ) then
    raise notice 'duplicate customer codes exist; unique index was not created';
  else
    execute $sql$
      create unique index if not exists customerdb_customer_code_unique
      on public.customerdb (upper(btrim(customer_code)))
      where customer_code is not null and btrim(customer_code) <> ''
    $sql$;
  end if;
end $$;

update public.customerdb
set is_test = true
where upper(btrim(customer_code)) = 'TEST0001'
  and is_test is distinct from true;

do $body$
declare
  cust_type text;
begin
  if to_regclass('public.payments') is not null then
    if not exists (
      select 1
      from information_schema.columns
      where table_schema = 'public'
        and table_name = 'payments'
        and column_name = 'amount_cents'
    ) then
      raise exception 'public.payments already exists without amount_cents. This script does not alter or drop that table.';
    end if;
    return;
  end if;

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

  execute format($sql$
    create table public.payments (
      id uuid primary key default gen_random_uuid(),
      customer_id %1$s not null references public.customerdb(id) on delete restrict,
      amount_cents integer not null check (amount_cents > 0),
      currency text not null default 'USD' check (currency = 'USD'),
      method text not null check (method in ('cash', 'card', 'check', 'other')),
      status text not null check (status in ('paid', 'refunded', 'partial')),
      paid_at timestamptz not null default now(),
      receipt_document_id uuid references public.documents(id) on delete restrict,
      recorded_by uuid references auth.users(id),
      notes text,
      created_at timestamptz not null default now()
    )
  $sql$, cust_type);
end
$body$;

create index if not exists payments_customer_idx on public.payments (customer_id, paid_at desc);

alter table public.payments enable row level security;
alter table public.payments force row level security;
revoke all on table public.payments from public, anon;
grant select, insert, update on table public.payments to authenticated;

drop policy if exists admin_select on public.payments;
drop policy if exists admin_insert on public.payments;
drop policy if exists admin_update on public.payments;

create policy admin_select on public.payments
  for select to authenticated using (public.is_admin());
create policy admin_insert on public.payments
  for insert to authenticated with check (public.is_admin());
create policy admin_update on public.payments
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Verification
select column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name = 'customerdb'
  and column_name in ('participant_count', 'mailing_address', 'is_test', 'access_code')
order by column_name;

select customer_code, is_test
from public.customerdb
where upper(btrim(customer_code)) = 'TEST0001';

select indexname
from pg_indexes
where schemaname = 'public'
  and indexname = 'customerdb_customer_code_unique';

select column_name, data_type
from information_schema.columns
where table_schema = 'public' and table_name = 'payments'
order by ordinal_position;

select c.relname, c.relrowsecurity, c.relforcerowsecurity
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname = 'payments';
