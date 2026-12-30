import { randomUUID } from "crypto";
import { supabase } from "../infrastructure/supabaseClient.js";
import { renderConsentText, validateConsentSubmission } from "../../../src/admin/logic/consent.js";
import { hashText } from "../../../src/admin/logic/hashText.js";
import { writeAudit } from "./audit.js";
import { renderConsentPdf } from "./consentPdf.js";
import { loadTemplate } from "./templates.js";

const BUCKET = "customer-files";

function clientIp(req) {
  const forwarded = req.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim().slice(0, 80);
  return (req.ip || "").slice(0, 80);
}

async function voidDraft(consentId) {
  await supabase.from("consent_forms").update({ status: "voided" }).eq("id", consentId).eq("status", "draft");
}

export async function signConsent(req, res) {
  const customerId = req.body?.customer_id;
  const template = loadTemplate(req.body?.template_id);
  const signatures = req.body?.signatures;
  if (!customerId) return res.status(400).json({ error: "customer_required" });
  return finishConsent(req, res, {
    customerId,
    template,
    signatures,
    staffUserId: req.staffUser.id,
    existingConsentId: null,
  });
}

export async function finishConsent(req, res, { customerId, template, signatures, staffUserId, existingConsentId }) {
  const errors = validateConsentSubmission(template, signatures);
  if (errors.length) return res.status(400).json({ error: errors[0], errors });

  const customer = await supabase.from("customerdb").select("id, email").eq("id", customerId).maybeSingle();
  if (customer.error) return res.status(500).json({ error: "customer_unavailable" });
  if (!customer.data) return res.status(404).json({ error: "customer_not_found" });

  let voidTarget = null;
  if (req.body.void_consent_id) {
    const previous = await supabase
      .from("consent_forms")
      .select("id, customer_id, status")
      .eq("id", req.body.void_consent_id)
      .maybeSingle();
    if (previous.error || !previous.data) return res.status(404).json({ error: "consent_not_found" });
    if (String(previous.data.customer_id) !== String(customerId) || previous.data.status !== "signed") {
      return res.status(409).json({ error: "consent_not_voidable" });
    }
    voidTarget = previous.data.id;
  }

  let consentId = existingConsentId;
  if (!consentId) {
    const draft = await supabase
      .from("consent_forms")
      .insert({
        customer_id: customerId,
        template_id: template.id,
        template_version: String(template.version),
        language: template.language,
        party_mode: template.partyMode,
        status: "draft",
        created_by: staffUserId,
      })
      .select("id")
      .single();
    if (draft.error) {
      console.error("consent_save_failed", draft.error.message);
      return res.status(500).json({ error: "consent_save_failed" });
    }
    consentId = draft.data.id;
  }
  const text = renderConsentText(template, signatures, {
    testType: String(req.body?.test_type || "").trim(),
  });
  const textHash = hashText(text);
  let pdf;
  try {
    pdf = await renderConsentPdf({ template, text, textHash, signatures });
  } catch {
    await voidDraft(consentId);
    return res.status(500).json({ error: "pdf_failed" });
  }

  const documentId = randomUUID();
  const pdfPath = `customers/${customerId}/${documentId}/1.pdf`;
  const pdfUpload = await supabase.storage.from(BUCKET).upload(pdfPath, pdf, {
    contentType: "application/pdf",
    upsert: false,
  });
  if (pdfUpload.error) {
    await voidDraft(consentId);
    return res.status(500).json({ error: "upload_failed" });
  }

  const signatureRows = [];
  for (let index = 0; index < signatures.length; index += 1) {
    const signature = signatures[index];
    let signaturePath = null;
    const rawSignature = String(signature.signaturePng || "");
    if (rawSignature.startsWith("data:image/png;base64,")) {
      signaturePath = `customers/${customerId}/signatures/${consentId}/${index}.png`;
      const buffer = Buffer.from(rawSignature.replace(/^data:image\/png;base64,/, ""), "base64");
      const imageUpload = await supabase.storage.from(BUCKET).upload(signaturePath, buffer, {
        contentType: "image/png",
        upsert: false,
      });
      if (imageUpload.error) {
        await voidDraft(consentId);
        return res.status(500).json({ error: "upload_failed" });
      }
    }
    signatureRows.push({
      consent_form_id: consentId,
      participant_id: signature.participantId || null,
      role: signature.role,
      printed_name: String(signature.printedName).trim(),
      date_of_birth: signature.dateOfBirth || null,
      biological_sex: signature.biologicalSex || null,
      acknowledgments: signature.acknowledgments || {},
      signature_storage_path: signaturePath,
      ip_address: clientIp(req),
      user_agent: (req.get("user-agent") || "").slice(0, 300),
      subject_key: signature.subjectKey || signature.forSubjectKey || null,
    });
  }

  const documentInsert = await supabase.from("documents").insert({
    id: documentId,
    customer_id: customerId,
    doc_type: "consent_signed",
    storage_path: pdfPath,
    original_filename: `${template.id}-v${template.version}.pdf`,
    mime_type: "application/pdf",
    byte_size: pdf.length,
    sha256: textHash,
    version: 1,
    uploaded_by: staffUserId,
    source: "generated",
    visible_to_customer: false,
  });
  if (documentInsert.error) {
    console.error("document_save_failed", documentInsert.error.message);
    await voidDraft(consentId);
    return res.status(500).json({ error: "document_save_failed" });
  }

  const signatureInsert = await supabase.from("consent_signatures").insert(signatureRows);
  if (signatureInsert.error) {
    console.error("consent_save_failed", signatureInsert.error.message);
    await voidDraft(consentId);
    return res.status(500).json({ error: "consent_save_failed" });
  }

  const signed = await supabase
    .from("consent_forms")
    .update({
      status: "signed",
      template_id: template.id,
      template_version: String(template.version),
      language: template.language,
      party_mode: template.partyMode,
      signed_at: new Date().toISOString(),
      document_id: documentId,
      text_sha256: textHash,
    })
    .eq("id", consentId)
    .eq("status", "draft");
  if (signed.error) {
    console.error("consent_save_failed", signed.error.message);
    return res.status(500).json({ error: "consent_save_failed" });
  }

  if (voidTarget) {
    const voided = await supabase.from("consent_forms").update({ status: "voided" }).eq("id", voidTarget);
    if (voided.error) {
      return res.status(201).json({ id: consentId, document_id: documentId, warning: "previous_not_voided" });
    }
    await writeAudit({
      userId: staffUserId,
      action: "consent.void",
      targetTable: "consent_forms",
      targetId: voidTarget,
      customerId,
    });
  }

  await writeAudit({
    userId: staffUserId,
    action: "consent.sign",
    targetTable: "consent_forms",
    targetId: consentId,
    customerId,
    metadata: {
      template_id: template.id,
      template_version: template.version,
      device: (req.get("user-agent") || "").slice(0, 300),
      signed_at: new Date().toISOString(),
    },
  });

  res.status(201).json({ id: consentId, document_id: documentId, text_sha256: textHash });
}
