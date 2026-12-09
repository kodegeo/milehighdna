-- Step 9 of 10. Removes the customerdb.is_admin column.
-- This does not delete customer rows. Staff membership lives in admin_users.
-- Run it after step 8. If the column is already gone, the statement is a no-op.

alter table public.customerdb drop column if exists is_admin;

-- Verification: the column is gone.
select count(*) as is_admin_columns_remaining
from information_schema.columns
where table_schema = 'public'
  and table_name = 'customerdb'
  and column_name = 'is_admin';
