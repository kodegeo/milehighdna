-- Step 3 of 10. Append-only staff audit log.
-- Records who did what, to which record, and when. Rows cannot be updated or deleted.

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id),
  action text not null,
  target_table text,
  target_id text,
  customer_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_log_customer_created_idx
  on public.audit_log (customer_id, created_at desc);

create index if not exists audit_log_created_idx
  on public.audit_log (created_at desc);

create or replace function public.prevent_audit_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'audit_log is append-only';
end;
$$;

drop trigger if exists audit_log_no_update on public.audit_log;
create trigger audit_log_no_update
  before update on public.audit_log
  for each row execute function public.prevent_audit_mutation();

drop trigger if exists audit_log_no_delete on public.audit_log;
create trigger audit_log_no_delete
  before delete on public.audit_log
  for each row execute function public.prevent_audit_mutation();

-- Verification: table exists and both guards are installed.
select c.relname, t.tgname
from pg_trigger t
join pg_class c on c.oid = t.tgrelid
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname = 'audit_log'
  and not t.tgisinternal
order by t.tgname;
