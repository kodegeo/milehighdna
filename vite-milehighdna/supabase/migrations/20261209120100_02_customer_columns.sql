-- Step 2 of 10. Adds nullable columns only. Does not delete or rewrite customer rows.
-- preferred_language chooses the results email (en or es).
-- access_code is the public results code. Missing codes show as "needs attention" in admin.

alter table public.customerdb add column if not exists access_code text;
alter table public.customerdb add column if not exists preferred_language text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'customerdb_preferred_language_check'
      and conrelid = 'public.customerdb'::regclass
  ) then
    alter table public.customerdb
      add constraint customerdb_preferred_language_check
      check (preferred_language is null or preferred_language in ('en', 'es'));
  end if;
end $$;

-- Verification: both columns exist and the language check is present.
select column_name, data_type, is_nullable
from information_schema.columns
where table_schema = 'public'
  and table_name = 'customerdb'
  and column_name in ('access_code', 'preferred_language')
order by column_name;
