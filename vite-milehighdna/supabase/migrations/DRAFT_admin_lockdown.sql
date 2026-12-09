-- SUPERSEDED. Do not run this draft.
-- Use the numbered files in this folder, in order, starting with 20261209120000_01_admin_users.sql.
-- DRAFT - DO NOT RUN until the app changes below are deployed.
-- Enabling RLS on customerdb/resultsdb breaks the public results lookup
-- (GetResults, GetResultsEs, MyResults*) until those pages call get_results_for_code().

-- 1. Admin allow-list tied to Supabase Auth users
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;
revoke execute on function public.is_admin() from anon;
grant execute on function public.is_admin() to authenticated;

-- 2. Public results lookup by access code (replaces anon table reads)
create or replace function public.get_results_for_code(p_code text)
returns table (customer_code text, first_name text, last_name text, file_path text, uploaded_at timestamptz)
language sql stable security definer set search_path = public
as $$
  select c.customer_code, c.first_name, c.last_name, r.file_path, r.created_at
  from public.customerdb c
  join public.resultsdb r on r.customer_id = c.id
  where upper(c.customer_code) = upper(p_code)
  order by r.created_at desc
  limit 1;
$$;
grant execute on function public.get_results_for_code(text) to anon, authenticated;

-- 3. Row-level security: admins only for staff tables
-- Policies are created BEFORE RLS is enabled, and only for tables that exist.
do $$
declare t text;
begin
  foreach t in array array['customerdb','participants','resultsdb','id_verifications'] loop
    if to_regclass('public.' || t) is null then
      raise notice 'skipping %: table does not exist', t;
      continue;
    end if;
    execute format('drop policy if exists admin_all on public.%I', t);
    execute format('create policy admin_all on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- 4. Admins must be added by hand, e.g.:
-- insert into public.admin_users (user_id) select id from auth.users where email = 'admin@milehighdnatesting.com';
