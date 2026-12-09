-- Step 10 of 10. DO NOT RUN THIS YET.
--
-- The public Get Results pages still open PDFs with the public URL of the
-- "results" bucket. Making that bucket private will break those links.
-- There is no customer login yet, so there is nowhere else for a customer to
-- open a file.
--
-- Do this only after:
--   1. You have run server/scripts/migrate-results-bucket.mjs
--   2. You have confirmed the copied files open from the admin download button
--   3. You have a customer download path that does not need a public bucket
--
-- The statement is commented out on purpose. Running this file changes nothing.

-- update storage.buckets
-- set public = false
-- where id = 'results';

-- Verification, after you uncomment and run the update:
-- select id, public from storage.buckets where id = 'results';

select id, public
from storage.buckets
where id = 'results';
