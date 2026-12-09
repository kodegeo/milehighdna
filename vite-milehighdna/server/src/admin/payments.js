import { supabase } from "../infrastructure/supabaseClient.js";
import { validatePaymentDraft } from "../../../src/admin/logic/payments.js";
import { writeAudit } from "./audit.js";
import { storeCustomerFile } from "./documents.js";

function fail(res, status, code, cause) {
  const message = typeof cause === "string" ? cause : cause?.message || code;
  return res.status(status).json({ error: code, message });
}

export async function createPayment(req, res) {
  const customerId = req.params.id;
  const body = req.body || {};
  const draft = {
    amount: body.amount,
    method: body.method,
    status: body.status,
    currency: body.currency || "USD",
    paid_at: body.paid_at,
  };
  const { errors, cents } = validatePaymentDraft(draft);
  if (errors.length) {
    return fail(res, 400, errors[0].code, errors[0].code);
  }

  const customer = await supabase.from("customerdb").select("id").eq("id", customerId).maybeSingle();
  if (customer.error) return fail(res, 500, "customer_unavailable", customer.error);
  if (!customer.data) return fail(res, 404, "customer_not_found", "customer_not_found");

  let receiptId = null;
  if (req.file) {
    const saved = await storeCustomerFile({
      customerId,
      docType: "receipt",
      file: req.file,
      userId: req.staffUser.id,
      notes: body.notes || null,
    });
    if (saved.error) return fail(res, saved.status, saved.error, saved.message);
    receiptId = saved.id;
  }

  const paidAt = draft.paid_at ? `${draft.paid_at}T00:00:00.000Z` : new Date().toISOString();
  const inserted = await supabase
    .from("payments")
    .insert({
      customer_id: customerId,
      amount_cents: cents,
      currency: "USD",
      method: draft.method,
      status: draft.status,
      paid_at: paidAt,
      receipt_document_id: receiptId,
      recorded_by: req.staffUser.id,
      notes: body.notes || null,
    })
    .select("id")
    .single();

  if (inserted.error) {
    const message = receiptId
      ? `${inserted.error.message} Receipt ${receiptId} was stored and was not deleted.`
      : inserted.error.message;
    return fail(res, 500, "payment_save_failed", message);
  }

  await writeAudit({
    userId: req.staffUser.id,
    action: "payment.create",
    targetTable: "payments",
    targetId: inserted.data.id,
    customerId,
    metadata: {
      amount_cents: cents,
      method: draft.method,
      status: draft.status,
      receipt_document_id: receiptId,
    },
  });

  res.status(201).json({ id: inserted.data.id, receipt_document_id: receiptId });
}
