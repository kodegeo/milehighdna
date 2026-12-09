import { supabase } from "../infrastructure/supabaseClient.js";
import { attentionFlags } from "../../../src/admin/logic/needsAttention.js";
import { customerSearchText } from "../../../src/admin/logic/customerCode.js";
import { validateCustomerDraft } from "../../../src/admin/logic/customerForm.js";
import { paymentStanding } from "../../../src/admin/logic/payments.js";
import { writeAudit } from "./audit.js";

const CUSTOMER_COLUMNS = "id, first_name, last_name, email, phone, customer_code, access_code, external_case_number, date_of_birth, test_type, notes, preferred_language, mailing_address, participant_count";

function sanitizeSearch(value) {
  return String(value || "").replace(/[%_,()]/g, " ").trim().slice(0, 80);
}

function fail(res, status, code, cause) {
  const message = typeof cause === "string" ? cause : cause?.message || code;
  return res.status(status).json({ error: code, message });
}

function likeExact(value) {
  return String(value).replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");
}

async function codeTaken(code, exceptId) {
  const { data, error } = await supabase
    .from("customerdb")
    .select("id, customer_code")
    .ilike("customer_code", likeExact(code));
  if (error) return { error };
  const taken = (data || []).some((row) => String(row.id) !== String(exceptId || ""));
  return { taken };
}

function missingRelation(error, name) {
  const message = error?.message || "";
  return new RegExp(name, "i").test(message) && /schema cache|does not exist|could not find/i.test(message);
}

async function testFlags(ids) {
  const flags = new Map();
  if (!ids?.length) return flags;
  const { data, error } = await supabase.from("customerdb").select("id, is_test").in("id", ids);
  if (error) return flags;
  (data || []).forEach((row) => flags.set(String(row.id), row.is_test === true));
  return flags;
}

export async function listCustomers(req, res) {
  const term = sanitizeSearch(req.query.q);
  let directoryResult = await supabase
    .from("customerdb")
    .select(CUSTOMER_COLUMNS)
    .order("id", { ascending: false })
    .limit(1000);
  if (directoryResult.error && /external_case_number/i.test(directoryResult.error.message || "")) {
    directoryResult = await supabase
      .from("customerdb")
      .select(CUSTOMER_COLUMNS.replace(", external_case_number", ""))
      .order("id", { ascending: false })
      .limit(1000);
  }
  const { data: directory, error } = directoryResult;

  if (error) return fail(res, 500, "customers_unavailable", error);

  const rows = directory || [];
  const filtered = term
    ? rows.filter((customer) => {
        return customerSearchText(customer).includes(term.toLowerCase());
      })
    : rows;

  const hideTest = req.query.exclude_test === "1";
  const flagged = await testFlags(filtered.map((customer) => customer.id));
  const withFlags = filtered.map((customer) => ({
    ...customer,
    is_test: flagged.get(String(customer.id)) === true,
  }));
  const afterTest = hideTest ? withFlags.filter((customer) => !customer.is_test) : withFlags;
  const visible = afterTest.slice(0, 100);
  const ids = visible.map((customer) => customer.id);
  let consents = [];
  let documents = [];
  let legacy = [];
  let participants = [];

  if (ids.length) {
    const [consentRes, documentRes, legacyRes, participantRes] = await Promise.all([
      supabase.from("consent_forms").select("customer_id, status, created_at").in("customer_id", ids),
      supabase.from("documents").select("customer_id, doc_type, deleted_at").in("customer_id", ids),
      supabase.from("resultsdb").select("customer_id").in("customer_id", ids),
      supabase.from("participants").select("customer_id").in("customer_id", ids),
    ]);
    if (consentRes.error || documentRes.error || legacyRes.error || participantRes.error) {
      return res.status(500).json({ error: "customers_unavailable" });
    }
    consents = consentRes.data || [];
    documents = documentRes.data || [];
    legacy = legacyRes.data || [];
    participants = participantRes.data || [];
  }

  const customers = visible.map((customer) => {
    const customerConsents = consents
      .filter((row) => String(row.customer_id) === String(customer.id))
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    const hasResult = documents.some(
      (row) => String(row.customer_id) === String(customer.id) && row.doc_type === "result" && !row.deleted_at
    ) || legacy.some((row) => String(row.customer_id) === String(customer.id));
    return {
      ...customer,
      participants_on_file: participants.filter((row) => String(row.customer_id) === String(customer.id)).length,
      consent_status: customerConsents[0]?.status || "none",
      result_status: hasResult ? "on_file" : "none",
      attention: attentionFlags(customer, rows),
    };
  });

  await writeAudit({
    userId: req.staffUser.id,
    action: "customer.list",
    targetTable: "customerdb",
    metadata: { count: customers.length, search: term ? "yes" : "no" },
  });

  res.json({
    customers,
    truncated: rows.length === 1000,
  });
}

export async function getCustomer(req, res) {
  const { id } = req.params;
  let customerRes = await supabase.from("customerdb").select(CUSTOMER_COLUMNS).eq("id", id).maybeSingle();
  if (customerRes.error && /external_case_number/i.test(customerRes.error.message || "")) {
    customerRes = await supabase
      .from("customerdb")
      .select(CUSTOMER_COLUMNS.replace(", external_case_number", ""))
      .eq("id", id)
      .maybeSingle();
  }
  if (customerRes.error) return fail(res, 500, "customer_unavailable", customerRes.error);
  if (!customerRes.data) return res.status(404).json({ error: "customer_not_found" });

  const [participants, consents, documents, sends, audit, legacy, payments] = await Promise.all([
    supabase.from("participants").select("*").eq("customer_id", id),
    supabase.from("consent_forms").select("*").eq("customer_id", id).order("created_at", { ascending: false }),
    supabase.from("documents").select("*").eq("customer_id", id).order("uploaded_at", { ascending: false }),
    supabase.from("result_sends").select("*").eq("customer_id", id).order("sent_at", { ascending: false }),
    supabase.from("audit_log").select("id, user_id, action, target_table, target_id, created_at").eq("customer_id", String(id)).order("created_at", { ascending: false }).limit(100),
    supabase.from("resultsdb").select("id, file_path, created_at, uploaded_by").eq("customer_id", id).order("created_at", { ascending: false }),
    supabase.from("payments").select("*").eq("customer_id", id).order("paid_at", { ascending: false }),
  ]);

  const failed = [participants, consents, documents, sends, audit, legacy].find((result) => result.error);
  if (failed) return fail(res, 500, "customer_unavailable", failed.error);
  const flags = await testFlags([id]);
  const paymentMissing = missingRelation(payments.error, "payments");
  if (payments.error && !paymentMissing) return fail(res, 500, "payments_unavailable", payments.error);
  const paymentRows = paymentMissing ? [] : (payments.data || []);

  await writeAudit({
    userId: req.staffUser.id,
    action: "customer.view",
    targetTable: "customerdb",
    targetId: id,
    customerId: id,
  });

  res.json({
    customer: { ...customerRes.data, is_test: flags.get(String(id)) === true },
    participants: participants.data || [],
    consents: consents.data || [],
    documents: (documents.data || []).filter((row) => !row.deleted_at),
    sends: sends.data || [],
    audit: audit.data || [],
    legacyResults: legacy.data || [],
    payments: paymentRows,
    payment_status: paymentStanding(paymentRows),
    payments_notice: paymentMissing ? payments.error.message : null,
  });
}

export async function createCustomer(req, res) {
  const body = { ...(req.body || {}) };
  delete body.customer_code;
  delete body.access_code;
  const problems = validateCustomerDraft(body, { mode: "create" });
  if (problems.length) return fail(res, 400, problems[0].code, problems[0].detail || problems[0].code);

  const firstName = String(body.first_name || "").trim();
  const lastName = String(body.last_name || "").trim();
  const language = body.preferred_language === "es" ? "es" : "en";
  const { data, error } = await supabase
    .from("customerdb")
    .insert({
      first_name: firstName,
      last_name: lastName,
      email: body.email || null,
      phone: body.phone || null,
      test_type: body.test_type || null,
      date_of_birth: body.date_of_birth || null,
      notes: body.notes || null,
      mailing_address: body.mailing_address || null,
      external_case_number: String(body.external_case_number || "").trim() || null,
      preferred_language: language,
      participant_count: Number(body.participant_count),
    })
    .select("id, customer_code")
    .single();

  if (error) {
    const taken = error.code === "23505" || /duplicate|unique/i.test(error.message || "");
    return fail(res, taken ? 409 : 500, taken ? "customer_code_taken" : "customer_create_failed", error);
  }
  if (!data?.customer_code) {
    return fail(res, 500, "customer_code_unavailable", "The database did not assign a customer code. Run the customer code migration.");
  }

  const participants = Array.isArray(body.participants) ? body.participants : [];
  if (participants.length) {
    const rows = participants
      .filter((person) => person.first_name || person.last_name)
      .map((person) => ({
        customer_id: data.id,
        first_name: person.first_name || "",
        last_name: person.last_name || "",
        date_of_birth: person.date_of_birth || null,
        relationship: person.relationship || null,
        guardian_name: person.guardian_name || null,
        notes: person.notes || null,
      }));
    if (rows.length) {
      const participantInsert = await supabase.from("participants").insert(rows);
      if (participantInsert.error) {
        return res.status(201).json({ id: data.id, warning: "participants_not_saved" });
      }
    }
  }

  await writeAudit({
    userId: req.staffUser.id,
    action: "customer.create",
    targetTable: "customerdb",
    targetId: data.id,
    customerId: data.id,
  });

  res.status(201).json({ id: data.id, customer_code: data.customer_code });
}

export async function updateCustomer(req, res) {
  const { id } = req.params;
  const body = req.body || {};
  const problems = validateCustomerDraft(body, { mode: "update" });
  if (problems.length) return fail(res, 400, problems[0].code, problems[0].detail || problems[0].code);

  const patch = {};
  if ("notes" in body) patch.notes = body.notes || null;
  if ("preferred_language" in body) {
    patch.preferred_language = body.preferred_language === "es" ? "es" : "en";
  }
  if ("first_name" in body) patch.first_name = String(body.first_name || "").trim();
  if ("last_name" in body) patch.last_name = String(body.last_name || "").trim();
  if ("email" in body) patch.email = body.email || null;
  if ("phone" in body) patch.phone = body.phone || null;
  if ("test_type" in body) patch.test_type = body.test_type || null;
  if ("date_of_birth" in body) patch.date_of_birth = body.date_of_birth || null;
  if ("participant_count" in body) patch.participant_count = Number(body.participant_count);
  if ("mailing_address" in body) patch.mailing_address = body.mailing_address || null;
  if ("external_case_number" in body) patch.external_case_number = String(body.external_case_number || "").trim() || null;
  let previousCode = null;
  if ("customer_code" in body) {
    const customerCode = String(body.customer_code || "").trim();
    if (!customerCode) return fail(res, 400, "customer_code_required", "customer_code_required");
    const current = await supabase.from("customerdb").select("customer_code").eq("id", id).maybeSingle();
    if (current.error) return fail(res, 500, "customer_unavailable", current.error);
    previousCode = current.data?.customer_code || null;
    if (customerCode !== previousCode) {
      const existing = await codeTaken(customerCode, id);
      if (existing.error) return fail(res, 500, "customer_unavailable", existing.error);
      if (existing.taken) return fail(res, 409, "customer_code_taken", `Customer code ${customerCode} is already in use.`);
      patch.customer_code = customerCode;
    }
  }
  if (!Object.keys(patch).length) return fail(res, 400, "nothing_to_update", "nothing_to_update");

  const { error } = await supabase.from("customerdb").update(patch).eq("id", id);
  if (error) {
    const taken = error.code === "23505" || /duplicate|unique/i.test(error.message || "");
    return fail(res, taken ? 409 : 500, taken ? "customer_code_taken" : "customer_update_failed", error);
  }

  const codeChanged = patch.customer_code && patch.customer_code !== previousCode;
  await writeAudit({
    userId: req.staffUser.id,
    action: codeChanged ? "customer_code.change" : "customer.update",
    targetTable: "customerdb",
    targetId: id,
    customerId: id,
    metadata: {
      fields: Object.keys(patch),
      ...(codeChanged ? { previous_customer_code: previousCode, customer_code: patch.customer_code } : {}),
    },
  });

  res.json({ ok: true });
}
