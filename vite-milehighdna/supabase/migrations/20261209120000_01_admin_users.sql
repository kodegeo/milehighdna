-- Step 1 of 10. Run this file by itself in the Supabase SQL editor.
-- Creates the staff allow-list and the is_admin() check used by AdminRoute.
-- Does not enable row-level security yet. Does not delete any rows.
-- After it succeeds, add yourself (replace the email, then run the insert once):
--   insert into public.admin_users (user_id)
--   select id from auth.users where email = 'you@milehighdnatesting.com';

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = auth.uid()
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- Verification: signed-out check is false, and the table exists.
select
  to_regclass('public.admin_users') as admin_users_table,
  public.is_admin() as signed_out_is_admin;
