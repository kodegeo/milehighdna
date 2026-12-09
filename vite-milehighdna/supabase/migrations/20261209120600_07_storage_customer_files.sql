-- Step 7 of 10. Private bucket for customer files.
-- Does not copy or hide the existing public "results" bucket.
-- Uploads from the admin app go through the server, which uses the service key.
-- Anonymous users get no policy on this bucket.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'customer-files',
  'customer-files',
  false,
  20971520,
  array['application/pdf', 'image/jpeg', 'image/png']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Verification: bucket exists and is private, with a 20 MB cap.
select id, public, file_size_limit, allowed_mime_types
from storage.buckets
where id = 'customer-files';
