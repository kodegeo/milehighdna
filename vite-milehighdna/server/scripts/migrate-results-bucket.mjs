/**
 * Copy files from the public "results" bucket into the private "customer-files" bucket.
 * Does not delete the originals and does not make "results" private.
 *
 * Run only after migrations 1–8, from vite-milehighdna/server:
 *   CONFIRM_MIGRATE=yes node scripts/migrate-results-bucket.mjs
 *
 * Requires SUPABASE_URL and SUPABASE_SERVICE_KEY (or SUPABASE_KEY) in the environment.
 */
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";

dotenv.config();

if (process.env.CONFIRM_MIGRATE !== "yes") {
  console.error("Refusing to copy files. Set CONFIRM_MIGRATE=yes when you mean to run this.");
  process.exit(1);
}

const supabaseUrl = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_KEY;
if (!supabaseUrl || !serviceKey) {
  console.error("SUPABASE_URL and SUPABASE_SERVICE_KEY are required.");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceKey);
const marker = (filePath) => `legacy-results:${filePath}`;

const { data: rows, error } = await supabase
  .from("resultsdb")
  .select("id, customer_id, file_path, created_at, uploaded_by");

if (error) {
  console.error(error.message);
  process.exit(1);
}

let copied = 0;
let skipped = 0;

for (const row of rows || []) {
  if (!row.file_path || !row.customer_id) {
    skipped += 1;
    continue;
  }

  const existing = await supabase
    .from("documents")
    .select("id")
    .eq("customer_id", row.customer_id)
    .eq("notes", marker(row.file_path))
    .maybeSingle();

  if (existing.data) {
    skipped += 1;
    continue;
  }

  const downloaded = await supabase.storage.from("results").download(row.file_path);
  if (downloaded.error || !downloaded.data) {
    console.error(`Skip ${row.file_path}: ${downloaded.error?.message || "no file"}`);
    skipped += 1;
    continue;
  }

  const bytes = Buffer.from(await downloaded.data.arrayBuffer());
  const documentId = crypto.randomUUID();
  const extension = row.file_path.toLowerCase().endsWith(".png")
    ? "png"
    : row.file_path.toLowerCase().endsWith(".jpg") || row.file_path.toLowerCase().endsWith(".jpeg")
      ? "jpg"
      : "pdf";
  const path = `customers/${row.customer_id}/${documentId}/1.${extension}`;
  const uploaded = await supabase.storage.from("customer-files").upload(path, bytes, {
    contentType: extension === "pdf" ? "application/pdf" : `image/${extension === "jpg" ? "jpeg" : "png"}`,
    upsert: false,
  });

  if (uploaded.error) {
    console.error(`Upload failed for ${row.file_path}: ${uploaded.error.message}`);
    skipped += 1;
    continue;
  }

  const inserted = await supabase.from("documents").insert({
    id: documentId,
    customer_id: row.customer_id,
    doc_type: "result",
    storage_path: path,
    original_filename: row.file_path,
    mime_type: extension === "pdf" ? "application/pdf" : `image/${extension === "jpg" ? "jpeg" : "png"}`,
    byte_size: bytes.length,
    version: 1,
    source: "manual",
    visible_to_customer: false,
    notes: marker(row.file_path),
    uploaded_at: row.created_at || new Date().toISOString(),
  });

  if (inserted.error) {
    console.error(`Row not saved for ${row.file_path}: ${inserted.error.message}`);
    skipped += 1;
    continue;
  }

  copied += 1;
}

console.log(`Copied ${copied}. Skipped ${skipped}. Originals were left in the results bucket.`);
