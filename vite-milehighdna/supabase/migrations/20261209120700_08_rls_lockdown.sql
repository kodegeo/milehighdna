-- Step 8 of 10. Run this only after steps 1–7 have succeeded.
-- Anonymous users lose direct table access to customer data.
-- Public results lookup keeps working through get_results_for_code(), which the
-- Get Results pages already call. The PDF files stay in the public results bucket
-- until you deliberately run step 10.
-- Staff access is is_admin(), not a shared password.

create or replace function public.get_results_for_code(p_code text)
returns table (
  customer_code text,
  first_name text,
  last_name text,
  file_path text,
  uploaded_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select c.customer_code, c.first_name, c.last_name, r.file_path, r.created_at
  from public.customerdb c
  join public.resultsdb r on r.customer_id = c.id
  where p_code is not null
    and length(trim(p_code)) > 0
    and (
      upper(c.customer_code) = upper(trim(p_code))
      or upper(c.access_code::text) = upper(trim(p_code))
    )
  order by r.created_at desc
  limit 1;
$$;

revoke all on function public.get_results_for_code(text) from public;
grant execute on function public.get_results_for_code(text) to anon, authenticated;

-- id_verifications is included only when that table exists. This database does not have it.
do $$
declare
  t text;
  grants text;
begin
  foreach t in array array[
    'customerdb',
    'participants',
    'resultsdb',
    'id_verifications',
    'admin_users',
    'documents',
    'consent_forms',
    'consent_signatures',
    'result_sends',
    'email_imports',
    'audit_log'
  ]
  loop
    if to_regclass('public.' || t) is null then
      raise notice 'skipping %, table is not in this database', t;
      continue;
    end if;

    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on table public.%I from public, anon', t);
    execute format('drop policy if exists admin_select on public.%I', t);
    execute format('drop policy if exists admin_insert on public.%I', t);
    execute format('drop policy if exists admin_update on public.%I', t);
    execute format('drop policy if exists admin_all on public.%I', t);

    if t = 'admin_users' then
      grants := 'select';
    elsif t in ('consent_signatures', 'result_sends', 'audit_log') then
      grants := 'select, insert';
    elsif t = 'email_imports' then
      grants := 'select, update';
    else
      grants := 'select, insert, update';
    end if;
    execute format('grant %s on table public.%I to authenticated', grants, t);

    execute format(
      'create policy admin_select on public.%I for select to authenticated using (public.is_admin())',
      t
    );

    if grants like '%insert%' then
      execute format(
        'create policy admin_insert on public.%I for insert to authenticated with check (public.is_admin())',
        t
      );
    end if;

    if grants like '%update%' then
      execute format(
        'create policy admin_update on public.%I for update to authenticated using (public.is_admin()) with check (public.is_admin())',
        t
      );
    end if;
  end loop;
end $$;

-- Verification: RLS is on, and a signed-out call of the results function still runs.
select c.relname, c.relrowsecurity, c.relforcerowsecurity
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in (
    'customerdb', 'participants', 'resultsdb', 'id_verifications',
    'documents', 'consent_forms', 'consent_signatures',
    'result_sends', 'email_imports', 'audit_log', 'admin_users'
  )
order by c.relname;

select count(*) as lookup_rows
from public.get_results_for_code('___no_such_code___');
