# Staff admin checklist

Run the SQL yourself, in order, in the Supabase SQL editor for Mile High DNA DB. Do not run `DRAFT_admin_lockdown.sql`. Do not run step 10.

1. `supabase/migrations/20261209120000_01_admin_users.sql`
2. `supabase/migrations/20261209120100_02_customer_columns.sql`
3. `supabase/migrations/20261209120200_03_audit_log.sql`
4. `supabase/migrations/20261209120300_04_documents.sql`
5. `supabase/migrations/20261209120400_05_consent.sql`
6. `supabase/migrations/20261209120500_06_sends_and_imports.sql`
7. `supabase/migrations/20261209120600_07_storage_customer_files.sql`
8. `supabase/migrations/20261209120700_08_rls_lockdown.sql`
9. `supabase/migrations/20261209120800_09_drop_customerdb_is_admin.sql`
10. `supabase/migrations/20261209121000_11_customer_form_and_payments.sql` — adds `participant_count` if needed, `is_test`, and the `payments` table. It marks customer code `TEST0001` with `is_test = true`. It does not delete that row. Reports should use `where is_test = false`.
11. `supabase/migrations/20261209122000_12_customer_code_sequence.sql` — new records receive `MH-YYYY-NNNN` from the database. It does not change existing customer codes and does not fill external case numbers.
12. `supabase/migrations/20261209123000_13_kiosk_pin_and_drafts.sql` — adds the staff kiosk PIN hash and a draft payload on consent forms. Unsigned drafts can be deleted. Signed and voided forms stay immutable. The 24-hour draft cleanup at the bottom is commented out. Run that delete only when you want old unsigned drafts removed. Set `KIOSK_TOKEN_SECRET` on the API server before using the iPad. Do not put the secret in the repo.
13. `supabase/migrations/20261209140000_14_consent_template_version_text.sql` — changes `consent_forms.template_version` from a whole number to text so a version such as `2026-09-06` can be saved. It does not change consent text or signatures.

Each file ends with a verification query. Step 9 drops the `customerdb.is_admin` column. It does not delete customer rows.

After step 1, add your login (this is the only staff allow-list):

```sql
insert into public.admin_users (user_id)
select id from auth.users where email = 'you@milehighdnatesting.com';
```

Set `SENDGRID_API_KEY` and, if the sender is not `results@milehighdnatesting.com`, `RESULTS_FROM_EMAIL`. The SendGrid sender must already be verified. Do not put those values in the repo.

## Local pass

1. From `vite-milehighdna/`, run `npm run dev`. Open `/admin/customers` signed out and confirm the admin login form appears. The public header should be gone.
2. Sign in as the user you inserted into `admin_users`. A different signed-in user should stay on the login form.
3. Switch language with the button in the header. The path should move between `/admin/...` and `/es/admin/...`, and the labels should change.
4. Search by name, code, email, and phone. A row missing `customer_code` or `access_code`, missing a date of birth, or sharing an email or name-plus-birth-date with another row shows Needs attention.
5. Add a customer. Open the profile. Confirm contact details, participant count, and staff notes. Notes should not appear on any public page.
6. Upload a PDF, a JPG, and a PNG under 20 MB. Try a file over 20 MB and confirm it is refused. On an iPhone photo, a HEIC file should be converted to JPG before upload.
7. Download a file, set the expiration to 1 day, and confirm the link opens. Replace a result and confirm the version becomes 2 and the old storage path is not reused. Choose Remove from list, cancel, then confirm. The row disappears from the list. The storage object is not deleted. A signed consent has no remove or replace button.
8. Leave Visible to customer off. Toggle it and confirm it stays off for a new upload.
9. On an iPad, open Start consent signing. Choose the English one-person form, hand off the device, read the section, leave a box unchecked, and confirm Next stays put. Check both boxes, including the email line marked pending attorney review. Enter the name and date of birth. For a date under 18, confirm a guardian must sign before the participant. Sign, then sign as the collector. Return the device and confirm the profile shows the form as signed, with a PDF under `consent_signed`.
10. Repeat in Spanish with the one-person Spanish form. The Spanish adult-and-child form must stay disabled and explain that it does not exist yet.
11. Open a signed consent and choose Correct with a new form. Submit a new one. The old row should become voided. The signed PDF should still download. Editing the signed row in the SQL editor should fail.
12. Upload a result PDF on `/admin/results` for a customer and a participant. Confirm it shows in the upload history and on the profile.
13. Send results. The subject must be “Mile High DNA Testing: a document is available” in English and “Mile High DNA Testing: documento disponible” in Spanish. The body has the customer’s name, one short description, and the link. It must not name the test type. Resend last link should create a second row in send history.
14. Open Email review. With no Gmail agent, the list is empty. Approving nothing should not send mail.
15. Open `/get-results` and `/es/consultar-resultados` with a real access code. The lookup uses `get_results_for_code`. Old admin URLs `/admin-uploader`, `/admin-dashboard`, `/es/admin-uploader`, and `/test-admin` should land in the new admin area and ask for the staff login.

## Copy existing result files

After the checklist above works:

```bash
cd vite-milehighdna/server
CONFIRM_MIGRATE=yes node scripts/migrate-results-bucket.mjs
```

That copies objects into `customer-files` and leaves the public `results` bucket in place. Step 10 stays commented out until customers can open a file without that public bucket.
