import { createHash, randomUUID } from "crypto";
import { supabase } from "../infrastructure/supabaseClient.js";
import { denverStamp, resultStorageName } from "../../../src/admin/logic/customerCode.js";
import { extensionForMime, isAllowedUpload } from "../../../src/admin/logic/files.js";
import { writeAudit } from "./audit.js";

const BUCKET = "customer-files";
const DOC_TYPES = ["result", "consent_signed", "id_document", "receipt", "other"];

function storagePath(customerId, documentId, version, extension) {
  return `customers/${customerId}/${documentId}/${version}.${extension}`;
}

async function uploadNewObject(path, buffer, mimeType) {
  return supabase.storage.from(BUCKET).upload(path, buffer, {
    contentType: mimeType,
    upsert: false,
  });
}

export async function storeCustomerFile({
  customerId,
  participantId,
  docType,
  file,
  userId,
  notes,
  source = "manual",
}) {
  if (!customerId) return { status: 400, error: "customer_required", message: "customer_required" };
  if (!DOC_TYPES.includes(docType) || docType === "consent_signed") {
    return { status: 400, error: "doc_type_invalid", message: "doc_type_invalid" };
  }
  if (!file) return { status: 400, error: "file_required", message: "file_required" };

  const problem = isAllowedUpload(file.mimetype, file.size);
  if (problem) return { status: 400, error: problem, message: problem };

  const documentId = randomUUID();
  const version = 1;
  const extension = extensionForMime(file.mimetype);
  let fileName = `${version}.${extension}`;
  let originalName = file.originalname;
  if (docType === "result") {
    const customer = await supabase.from("customerdb").select("customer_code, test_type").eq("id", customerId).maybeSingle();
    if (customer.error) return { status: 500, error: "customer_unavailable", message: customer.error.message || "customer_unavailable" };
    if (!customer.data?.customer_code) {
      return { status: 400, error: "customer_code_required", message: "This customer has no customer code yet." };
    }
    fileName = resultStorageName({
      customerCode: customer.data.customer_code,
      testType: customer.data.test_type,
      stamp: denverStamp(),
      documentId,
      version,
      extension,
    });
    originalName = fileName;
  }
  const path = docType === "result"
    ? `customers/${customerId}/${documentId}/${fileName}`
    : storagePath(customerId, documentId, version, extension);
  const sha256 = createHash("sha256").update(file.buffer).digest("hex");
  const uploaded = await uploadNewObject(path, file.buffer, file.mimetype);
  if (uploaded.error) {
    return { status: 500, error: "upload_failed", message: uploaded.error.message || "upload_failed" };
  }

  const { error } = await supabase.from("documents").insert({
    id: documentId,
    customer_id: customerId,
    participant_id: participantId || null,
    doc_type: docType,
    storage_path: path,
    original_filename: originalName,
    mime_type: file.mimetype,
    byte_size: file.size,
    sha256,
    version,
    uploaded_by: userId,
    source,
    visible_to_customer: false,
    notes: notes || null,
  });

  if (error) {
    await supabase.storage.from(BUCKET).remove([path]);
    return { status: 500, error: "document_save_failed", message: error.message || "document_save_failed" };
  }

  await writeAudit({
    userId,
    action: "document.upload",
    targetTable: "documents",
    targetId: documentId,
    customerId,
    metadata: { doc_type: docType, version },
  });

  return { id: documentId };
}

export async function uploadDocument(req, res) {
  const saved = await storeCustomerFile({
    customerId: req.body.customer_id,
    participantId: req.body.participant_id,
    docType: req.body.doc_type || "other",
    file: req.file,
    userId: req.staffUser.id,
    notes: req.body.notes,
  });
  if (saved.error) {
    return res.status(saved.status).json({ error: saved.error, message: saved.message });
  }
  res.status(201).json({ id: saved.id });
}

export async function replaceDocument(req, res) {
  const file = req.file;
  if (!file) return res.status(400).json({ error: "file_required" });
  const problem = isAllowedUpload(file.mimetype, file.size);
  if (problem) return res.status(400).json({ error: problem });

  const { data: existing, error } = await supabase
    .from("documents")
    .select("*")
    .eq("id", req.params.id)
    .maybeSingle();
  if (error) return res.status(500).json({ error: "document_unavailable" });
  if (!existing || existing.deleted_at) return res.status(404).json({ error: "document_not_found" });
  if (existing.doc_type === "consent_signed") return res.status(409).json({ error: "consent_immutable" });

  const extension = extensionForMime(file.mimetype);
  const version = Number(existing.version || 1) + 1;
  let path = storagePath(existing.customer_id, existing.id, version, extension);
  let originalName = file.originalname;
  if (existing.doc_type === "result") {
    const customer = await supabase.from("customerdb").select("customer_code, test_type").eq("id", existing.customer_id).maybeSingle();
    if (customer.error) return res.status(500).json({ error: "customer_unavailable", message: customer.error.message });
    if (!customer.data?.customer_code) {
      return res.status(400).json({ error: "customer_code_required", message: "This customer has no customer code yet." });
    }
    const fileName = resultStorageName({
      customerCode: customer.data.customer_code,
      testType: customer.data.test_type,
      stamp: denverStamp(),
      documentId: existing.id,
      version,
      extension,
    });
    path = `customers/${existing.customer_id}/${existing.id}/${fileName}`;
    originalName = fileName;
  }
  const sha256 = createHash("sha256").update(file.buffer).digest("hex");
  const uploaded = await uploadNewObject(path, file.buffer, file.mimetype);
  if (uploaded.error) return res.status(500).json({ error: "upload_failed" });

  const update = await supabase
    .from("documents")
    .update({
      storage_path: path,
      original_filename: originalName,
      mime_type: file.mimetype,
      byte_size: file.size,
      sha256,
      version,
      uploaded_by: req.staffUser.id,
      uploaded_at: new Date().toISOString(),
    })
    .eq("id", existing.id);

  if (update.error) return res.status(500).json({ error: "document_save_failed" });

  await writeAudit({
    userId: req.staffUser.id,
    action: "document.replace",
    targetTable: "documents",
    targetId: existing.id,
    customerId: existing.customer_id,
    metadata: { version },
  });

  res.json({ id: existing.id, version });
}

export async function downloadDocument(req, res) {
  const days = Number(req.body?.expires_in_days ?? 7);
  if (!Number.isFinite(days) || days < 1 || days > 30) {
    return res.status(400).json({ error: "expiry_invalid" });
  }

  const { data: existing, error } = await supabase
    .from("documents")
    .select("id, customer_id, storage_path, deleted_at, doc_type")
    .eq("id", req.params.id)
    .maybeSingle();
  if (error) return res.status(500).json({ error: "document_unavailable" });
  if (!existing || existing.deleted_at) return res.status(404).json({ error: "document_not_found" });

  const expiresIn = days * 24 * 60 * 60;
  const signed = await supabase.storage.from(BUCKET).createSignedUrl(existing.storage_path, expiresIn);
  if (signed.error || !signed.data?.signedUrl) return res.status(500).json({ error: "link_failed" });

  await writeAudit({
    userId: req.staffUser.id,
    action: "document.download",
    targetTable: "documents",
    targetId: existing.id,
    customerId: existing.customer_id,
    metadata: { expires_in_days: days },
  });

  res.json({
    url: signed.data.signedUrl,
    expires_at: new Date(Date.now() + expiresIn * 1000).toISOString(),
  });
}

export async function softDeleteDocument(req, res) {
  if (req.body?.confirm !== true) return res.status(400).json({ error: "confirm_required" });

  const { data: existing, error } = await supabase
    .from("documents")
    .select("id, customer_id, doc_type, deleted_at")
    .eq("id", req.params.id)
    .maybeSingle();
  if (error) return res.status(500).json({ error: "document_unavailable" });
  if (!existing || existing.deleted_at) return res.status(404).json({ error: "document_not_found" });
  if (existing.doc_type === "consent_signed") return res.status(409).json({ error: "consent_immutable" });

  const update = await supabase
    .from("documents")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", existing.id);
  if (update.error) return res.status(500).json({ error: "document_save_failed" });

  await writeAudit({
    userId: req.staffUser.id,
    action: "document.soft_delete",
    targetTable: "documents",
    targetId: existing.id,
    customerId: existing.customer_id,
  });

  res.json({ ok: true });
}

export async function setDocumentVisibility(req, res) {
  if (typeof req.body?.visible_to_customer !== "boolean") {
    return res.status(400).json({ error: "visibility_invalid" });
  }

  const { data: existing, error } = await supabase
    .from("documents")
    .select("id, customer_id, deleted_at")
    .eq("id", req.params.id)
    .maybeSingle();
  if (error) return res.status(500).json({ error: "document_unavailable" });
  if (!existing || existing.deleted_at) return res.status(404).json({ error: "document_not_found" });

  const update = await supabase
    .from("documents")
    .update({ visible_to_customer: req.body.visible_to_customer })
    .eq("id", existing.id);
  if (update.error) return res.status(500).json({ error: "document_save_failed" });

  await writeAudit({
    userId: req.staffUser.id,
    action: "document.visibility",
    targetTable: "documents",
    targetId: existing.id,
    customerId: existing.customer_id,
    metadata: { visible_to_customer: req.body.visible_to_customer },
  });

  res.json({ ok: true });
}
