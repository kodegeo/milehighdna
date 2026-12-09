import { supabase } from "../infrastructure/supabaseClient.js";
import { signKioskToken, tokenAllows, verifyKioskToken } from "../../../src/admin/logic/kioskToken.js";
import { hashPin, pinIsValid, verifyPin } from "../../../src/admin/logic/kioskPin.js";
import { stripSignatures } from "../../../src/admin/logic/kioskFlow.js";
import { consentTemplateId } from "../../../src/admin/logic/customerForm.js";
import { loadTemplate } from "./templates.js";
import { finishConsent } from "./consents.js";
import { writeAudit } from "./audit.js";

function secret() {
  return process.env.KIOSK_TOKEN_SECRET || "";
}

function fail(res, status, code, cause) {
  const technical = typeof cause === "string" ? cause : cause?.message || "";
  if (technical && technical !== code) console.error(code, technical);
  return res.status(status).json({ error: code });
}

async function clearOldDrafts() {
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  await supabase.from("consent_forms").delete().eq("status", "draft").lt("created_at", cutoff);
}

function readToken(req) {
  const checked = verifyKioskToken(req.body?.token, secret());
  if (checked.error) return checked;
  if (!tokenAllows(checked.token, { consentId: req.body?.consent_id, customerId: req.body?.customer_id })) {
    return { error: "consent_scope" };
  }
  return checked;
}

export async function pinStatus(req, res) {
  const row = await supabase.from("admin_users").select("kiosk_pin_hash").eq("user_id", req.staffUser.id).maybeSingle();
  if (row.error) return fail(res, 500, "pin_unavailable", row.error);
  res.json({ set: Boolean(row.data?.kiosk_pin_hash) });
}

export async function setPin(req, res) {
  if (!pinIsValid(req.body?.pin)) return fail(res, 400, "pin_invalid", "Use 4 to 8 digits.");
  const saved = await supabase
    .from("admin_users")
    .update({ kiosk_pin_hash: hashPin(req.body.pin) })
    .eq("user_id", req.staffUser.id);
  if (saved.error) return fail(res, 500, "pin_save_failed", saved.error);
  await writeAudit({
    userId: req.staffUser.id,
    action: "kiosk.pin_set",
    targetTable: "admin_users",
    targetId: req.staffUser.id,
  });
  res.json({ ok: true });
}

export async function startKioskSession(req, res) {
  if (!secret()) return fail(res, 500, "kiosk_secret_missing", "Set KIOSK_TOKEN_SECRET on the server.");
  const customerId = req.body?.customer_id;
  if (!customerId) return fail(res, 400, "customer_required", "customer_required");
  const customer = await supabase
    .from("customerdb")
    .select("id, participant_count, preferred_language")
    .eq("id", customerId)
    .maybeSingle();
  if (customer.error) return fail(res, 500, "customer_unavailable", customer.error);
  if (!customer.data) return fail(res, 404, "customer_not_found", "customer_not_found");

  await clearOldDrafts();
  const templateId = req.body?.template_id || consentTemplateId(customer.data.participant_count, customer.data.preferred_language);
  const template = loadTemplate(templateId);
  if (!template || template.unavailable) return fail(res, 400, "template_unavailable", "template_unavailable");

  const draft = await supabase
    .from("consent_forms")
    .insert({
      customer_id: customerId,
      template_id: template.id,
      template_version: String(template.version),
      language: template.language,
      party_mode: template.partyMode,
      status: "draft",
      created_by: req.staffUser.id,
    })
    .select("id")
    .single();
  if (draft.error) return fail(res, 500, "consent_save_failed", draft.error);

  const token = signKioskToken({
    consentId: draft.data.id,
    customerId,
    staffUserId: req.staffUser.id,
  }, secret());
  await writeAudit({
    userId: req.staffUser.id,
    action: "kiosk.start",
    targetTable: "consent_forms",
    targetId: draft.data.id,
    customerId,
    metadata: { device: (req.get("user-agent") || "").slice(0, 300) },
  });
  res.status(201).json({ token });
}

async function loadScopedForm(token) {
  let form = await supabase
    .from("consent_forms")
    .select("id, customer_id, template_id, status, created_by, draft_payload")
    .eq("id", token.consentId)
    .maybeSingle();
  if (form.error && /draft_payload/i.test(form.error.message || "")) {
    form = await supabase
      .from("consent_forms")
      .select("id, customer_id, template_id, status, created_by")
      .eq("id", token.consentId)
      .maybeSingle();
  }
  if (form.error) return { error: "consent_unavailable", message: form.error.message, status: 500 };
  if (!form.data) return { error: "consent_not_found", status: 404 };
  if (String(form.data.customer_id) !== String(token.customerId)) return { error: "consent_scope", status: 403 };
  if (String(form.data.created_by || "") !== String(token.staffUserId)) return { error: "consent_scope", status: 403 };
  return { form: form.data };
}

export async function openKiosk(req, res) {
  const checked = readToken(req);
  if (checked.error) return fail(res, checked.error === "token_expired" ? 401 : 403, checked.error, checked.error);
  const scoped = await loadScopedForm(checked.token);
  if (scoped.error) return fail(res, scoped.status, scoped.error, scoped.message || scoped.error);
  const template = loadTemplate(scoped.form.template_id);
  let customer = await supabase.from("customerdb").select("email, participant_count, test_type").eq("id", checked.token.customerId).maybeSingle();
  if (customer.error && /test_type/i.test(customer.error.message || "")) {
    customer = await supabase.from("customerdb").select("email, participant_count").eq("id", checked.token.customerId).maybeSingle();
  }
  if (customer.error) return fail(res, 500, "customer_unavailable", customer.error);
  const people = await supabase
    .from("participants")
    .select("first_name, last_name, date_of_birth")
    .eq("customer_id", checked.token.customerId);
  res.json({
    status: scoped.form.status,
    template,
    participantCount: Number(customer.data?.participant_count) || 1,
    emailOnFile: Boolean(customer.data?.email),
    testType: customer.data?.test_type || "",
    participants: (people.data || []).map((person) => ({
      printedName: `${person.first_name || ""} ${person.last_name || ""}`.trim(),
      dateOfBirth: person.date_of_birth || "",
    })),
    draft: scoped.form.draft_payload?.signers || null,
  });
}

export async function setKioskLanguage(req, res) {
  const checked = readToken(req);
  if (checked.error) return fail(res, 401, checked.error, checked.error);
  const scoped = await loadScopedForm(checked.token);
  if (scoped.error) return fail(res, scoped.status, scoped.error, scoped.message || scoped.error);
  if (scoped.form.status !== "draft") return fail(res, 409, "consent_closed", "consent_closed");
  const language = req.body?.language === "es" ? "es" : "en";
  const nextId = String(scoped.form.template_id || "").replace(/-(en|es)$/, `-${language}`);
  const template = loadTemplate(nextId);
  if (!template || template.unavailable || template.placeholder) {
    return fail(res, 400, "template_unavailable", "This form is not available in that language yet.");
  }
  const saved = await supabase
    .from("consent_forms")
    .update({
      template_id: template.id,
      template_version: String(template.version),
      language: template.language,
      party_mode: template.partyMode,
    })
    .eq("id", scoped.form.id)
    .eq("status", "draft");
  if (saved.error) return fail(res, 500, "consent_save_failed", saved.error);
  res.json({ template });
}

export async function saveKioskDraft(req, res) {
  const checked = readToken(req);
  if (checked.error) return fail(res, 401, checked.error, checked.error);
  const scoped = await loadScopedForm(checked.token);
  if (scoped.error) return fail(res, scoped.status, scoped.error, scoped.message || scoped.error);
  if (scoped.form.status !== "draft") return fail(res, 409, "consent_closed", "consent_closed");
  const saved = await supabase
    .from("consent_forms")
    .update({ draft_payload: { signers: stripSignatures(req.body?.signers) } })
    .eq("id", checked.token.consentId)
    .eq("status", "draft");
  if (saved.error) return fail(res, 500, "draft_save_failed", saved.error);
  res.json({ ok: true });
}

export async function submitKiosk(req, res) {
  const checked = readToken(req);
  if (checked.error) return fail(res, 401, checked.error, checked.error);
  const scoped = await loadScopedForm(checked.token);
  if (scoped.error) return fail(res, scoped.status, scoped.error, scoped.message || scoped.error);
  if (scoped.form.status !== "draft") return fail(res, 409, "consent_closed", "consent_closed");
  const template = loadTemplate(scoped.form.template_id);
  return finishConsent(req, res, {
    customerId: checked.token.customerId,
    template,
    signatures: req.body?.signatures,
    staffUserId: checked.token.staffUserId,
    existingConsentId: checked.token.consentId,
  });
}

export async function exitKiosk(req, res) {
  const checked = readToken(req);
  if (checked.error) return fail(res, 401, checked.error, checked.error);
  const row = await supabase.from("admin_users").select("kiosk_pin_hash").eq("user_id", checked.token.staffUserId).maybeSingle();
  if (row.error) return fail(res, 500, "pin_unavailable", row.error);
  if (!verifyPin(req.body?.pin, row.data?.kiosk_pin_hash)) return fail(res, 403, "pin_incorrect", "pin_incorrect");
  res.json({ ok: true });
}
