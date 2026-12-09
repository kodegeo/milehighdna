-- Step 12. New customer codes are MH-YYYY-NNNN, assigned in the database.
-- Existing customer_code values are not updated. Result files already use them.
-- external_case_number is optional and is not backfilled.
-- Do not run this against a database where you have not read the verification queries.

create table if not exists public.customer_code_counters (
  year integer primary key,
  last_value integer not null
);

alter table public.customerdb add column if not exists external_case_number text;

create or replace function public.next_customer_code()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  code_year integer := extract(year from timezone('America/Denver', now()))::integer;
  issued integer;
begin
  insert into public.customer_code_counters as counters (year, last_value)
  values (code_year, 1)
  on conflict (year) do update
    set last_value = counters.last_value + 1
  returning last_value into issued;

  return 'MH-' || code_year::text || '-' || lpad(issued::text, 4, '0');
end;
$$;

create or replace function public.assign_customer_code()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' and (new.customer_code is null or btrim(new.customer_code) = '') then
    new.customer_code := public.next_customer_code();
  end if;
  return new;
end;
$$;

drop trigger if exists customerdb_assign_customer_code on public.customerdb;
create trigger customerdb_assign_customer_code
  before insert on public.customerdb
  for each row
  execute function public.assign_customer_code();

revoke all on table public.customer_code_counters from public, anon, authenticated;
revoke all on function public.next_customer_code() from public;
revoke all on function public.assign_customer_code() from public;
grant execute on function public.next_customer_code() to service_role;
grant execute on function public.assign_customer_code() to service_role;

do $$
begin
  if exists (
    select 1
    from public.customerdb
    where customer_code is not null
    group by customer_code
    having count(*) > 1
  ) then
    raise notice 'duplicate customer_code values exist; unique constraint was not added';
  elsif not exists (
    select 1 from pg_constraint
    where conname = 'customerdb_customer_code_key'
      and conrelid = 'public.customerdb'::regclass
  ) then
    alter table public.customerdb
      add constraint customerdb_customer_code_key unique (customer_code);
  end if;
end $$;

-- Verification. These queries do not change customer_code or external_case_number.
select column_name, data_type, is_nullable
from information_schema.columns
where table_schema = 'public'
  and table_name = 'customerdb'
  and column_name = 'external_case_number';

select conname
from pg_constraint
where conrelid = 'public.customerdb'::regclass
  and conname = 'customerdb_customer_code_key';

select count(*) as existing_codes_outside_new_format
from public.customerdb
where customer_code is not null
  and customer_code !~ '^MH-[0-9]{4}-[0-9]{4,}$';
