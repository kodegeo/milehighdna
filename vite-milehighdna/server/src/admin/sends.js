import { supabase } from "../infrastructure/supabaseClient.js";
import { buildResultEmail, subjectIsSafe } from "../../../src/admin/logic/emailCopy.js";
import { writeAudit } from "./audit.js";

const BUCKET = "customer-files";

function expiryDays(value) {
  const days = Number(value ?? 7);
  if (!Number.isFinite(days) || days < 1 || days > 30) return null;
  return days;
}

async function deliver({ req, customer, document, days, language }) {
  const name = `${customer.first_name || ""} ${customer.last_name || ""}`.trim();
  if (!name || !customer.email) return { error: "recipient_incomplete", status: 400 };

  const expiresIn = days * 24 * 60 * 60;
  const signed = await supabase.storage.from(BUCKET).createSignedUrl(document.storage_path, expiresIn);
  if (signed.error || !signed.data?.signedUrl) return { error: "link_failed", status: 500 };

  const expiresOn = new Date(Date.now() + expiresIn * 1000).toLocaleString(
    language === "es" ? "es-US" : "en-US",
    { timeZone: "America/Denver" }
  );
  const message = buildResultEmail({
    language,
    customerName: name,
    link: signed.data.signedUrl,
    expiresOn,
  });
  if (!subjectIsSafe(message.subject, { customerName: name, testType: customer.test_type })) {
    return { error: "subject_unsafe", status: 500 };
  }

  const apiKey = process.env.SENDGRID_API_KEY;
  const from = process.env.RESULTS_FROM_EMAIL || "results@milehighdnatesting.com";
  if (!apiKey) return { error: "email_not_configured", status: 503 };

  const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      personalizations: [{ to: [{ email: customer.email }] }],
      from: { email: from, name: "Mile High DNA Testing" },
      subject: message.subject,
      content: [{ type: "text/plain", value: message.text }],
    }),
  });

  const status = response.ok ? "sent" : "failed";
  const expiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();
  await supabase.from("result_sends").insert({
    customer_id: customer.id,
    document_id: document.id,
    recipient_email: customer.email,
    link_expires_at: expiresAt,
    sent_by: req.staffUser.id,
    status,
    language,
  });

  await writeAudit({
    userId: req.staffUser.id,
    action: "result.email",
    targetTable: "documents",
    targetId: document.id,
    customerId: customer.id,
    metadata: { status, expires_in_days: days, language },
  });

  if (!response.ok) return { error: "email_failed", status: 502 };
  return { ok: true, expires_at: expiresAt };
}

async function loadSendContext(customerId, documentId) {
  const customer = await supabase
    .from("customerdb")
    .select("id, first_name, last_name, email, test_type, preferred_language")
    .eq("id", customerId)
    .maybeSingle();
  if (customer.error) return { error: "customer_unavailable", status: 500 };
  if (!customer.data) return { error: "customer_not_found", status: 404 };

  const document = await supabase
    .from("documents")
    .select("id, customer_id, storage_path, doc_type, deleted_at")
    .eq("id", documentId)
    .maybeSingle();
  if (document.error) return { error: "document_unavailable", status: 500 };
  if (!document.data || document.data.deleted_at) return { error: "document_not_found", status: 404 };
  if (String(document.data.customer_id) !== String(customerId) || document.data.doc_type !== "result") {
    return { error: "result_document_required", status: 400 };
  }
  return { customer: customer.data, document: document.data };
}

export async function sendResult(req, res) {
  const days = expiryDays(req.body?.expires_in_days);
  if (!days) return res.status(400).json({ error: "expiry_invalid" });
  const context = await loadSendContext(req.body?.customer_id, req.body?.document_id);
  if (context.error) return res.status(context.status).json({ error: context.error });

  const language = req.body?.language === "es" || req.body?.language === "en"
    ? req.body.language
    : context.customer.preferred_language || "en";
  const result = await deliver({ req, ...context, days, language });
  if (result.error) return res.status(result.status).json({ error: result.error });
  res.json(result);
}

export async function resendResult(req, res) {
  const days = expiryDays(req.body?.expires_in_days ?? 7);
  if (!days) return res.status(400).json({ error: "expiry_invalid" });
  const customerId = req.body?.customer_id;
  if (!customerId) return res.status(400).json({ error: "customer_required" });

  const previous = await supabase
    .from("result_sends")
    .select("document_id, language")
    .eq("customer_id", customerId)
    .order("sent_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (previous.error) return res.status(500).json({ error: "send_history_unavailable" });
  if (!previous.data) return res.status(404).json({ error: "no_previous_send" });

  const context = await loadSendContext(customerId, previous.data.document_id);
  if (context.error) return res.status(context.status).json({ error: context.error });
  const result = await deliver({
    req,
    ...context,
    days,
    language: previous.data.language || "en",
  });
  if (result.error) return res.status(result.status).json({ error: result.error });
  res.json(result);
}
