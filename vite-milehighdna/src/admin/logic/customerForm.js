const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function dobDerivedCode(dob) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dob || "").trim());
  if (!match) return null;
  return `${match[1].slice(1)}-${match[2]}-${match[3]}`;
}

export function isDobDerivedCode(code, dob) {
  const derived = dobDerivedCode(dob);
  return Boolean(derived && String(code || "").trim() === derived);
}

export function generateCustomerCode(bytes) {
  if (!bytes || bytes.length < 6) throw new Error("bytes_required");
  let code = "MH";
  for (let index = 0; index < 6; index += 1) {
    code += CODE_ALPHABET[bytes[index] % CODE_ALPHABET.length];
  }
  return code;
}

export function customerCodeForSave(draft, bytes) {
  const typed = String(draft?.customer_code || "").trim();
  if (typed) return typed;
  return generateCustomerCode(bytes);
}

export function validateCustomerDraft(draft, { mode = "create" } = {}) {
  const errors = [];
  const first = String(draft?.first_name ?? "").trim();
  const last = String(draft?.last_name ?? "").trim();
  const namesSent = mode === "create" || "first_name" in (draft || {}) || "last_name" in (draft || {});
  if (namesSent && (!first || !last)) errors.push({ code: "name_required" });

  const countSent = mode === "create" || "participant_count" in (draft || {});
  if (countSent) {
    const count = Number(draft?.participant_count);
    if (!Number.isInteger(count) || count < 1 || count > 10) {
      errors.push({ code: "participant_count_invalid" });
    }
  }

  const language = draft?.preferred_language;
  if (language && language !== "en" && language !== "es") {
    errors.push({ code: "language_invalid" });
  }

  if (draft && "access_code" in draft && String(draft.access_code || "").trim()) {
    const accessCode = String(draft.access_code).trim();
    if (!UUID_PATTERN.test(accessCode)) {
      errors.push({ code: "access_code_invalid", detail: accessCode });
    }
  }

  const code = String(draft?.customer_code || "").trim();
  if (isDobDerivedCode(code, draft?.date_of_birth)) {
    errors.push({ code: "customer_code_from_dob", detail: code });
  }

  return errors;
}

export function customerPayload(draft) {
  return {
    first_name: String(draft?.first_name || "").trim(),
    last_name: String(draft?.last_name || "").trim(),
    email: String(draft?.email || "").trim(),
    phone: String(draft?.phone || "").trim(),
    date_of_birth: draft?.date_of_birth || "",
    test_type: String(draft?.test_type || "").trim(),
    participant_count: Number(draft?.participant_count),
    mailing_address: String(draft?.mailing_address || "").trim(),
    preferred_language: draft?.preferred_language === "es" ? "es" : "en",
    customer_code: String(draft?.customer_code || "").trim(),
    notes: String(draft?.notes || ""),
  };
}

export const emptyCustomer = {
  first_name: "",
  last_name: "",
  email: "",
  phone: "",
  date_of_birth: "",
  test_type: "",
  participant_count: "1",
  mailing_address: "",
  preferred_language: "en",
  customer_code: "",
  notes: "",
};

export function draftFromCustomer(customer) {
  return {
    first_name: customer.first_name || "",
    last_name: customer.last_name || "",
    email: customer.email || "",
    phone: customer.phone || "",
    date_of_birth: String(customer.date_of_birth || "").slice(0, 10),
    test_type: customer.test_type || "",
    participant_count: customer.participant_count == null || customer.participant_count === "" ? "" : String(customer.participant_count),
    mailing_address: customer.mailing_address || "",
    preferred_language: customer.preferred_language === "es" ? "es" : "en",
    customer_code: customer.customer_code || "",
    notes: customer.notes || "",
  };
}

export function prepareCustomerSubmit(draft, mode) {
  const problems = validateCustomerDraft(draft, { mode });
  if (problems.length) return { problems };
  return { payload: customerPayload(draft) };
}

export function consentTemplateId(participantCount, language) {
  const count = Number(participantCount);
  const lang = language === "es" ? "es" : "en";
  return count > 1 ? `children-${lang}` : `standard-${lang}`;
}
