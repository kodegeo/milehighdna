export function normalizePersonName(customer) {
  return `${customer.first_name || ""} ${customer.last_name || ""}`
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export function isPossibleDuplicate(left, right) {
  if (String(left.id) === String(right.id)) return false;
  const leftEmail = String(left.email || "").trim().toLowerCase();
  const rightEmail = String(right.email || "").trim().toLowerCase();
  if (leftEmail && leftEmail === rightEmail) return true;
  const leftName = normalizePersonName(left);
  const rightName = normalizePersonName(right);
  const leftDob = left.date_of_birth || "";
  const rightDob = right.date_of_birth || "";
  return Boolean(leftName && leftName === rightName && leftDob && leftDob === rightDob);
}

export function attentionFlags(customer, directory) {
  const flags = [];
  const hasCustomerCode = String(customer.customer_code || "").trim().length > 0;
  const hasAccessCode = String(customer.access_code || "").trim().length > 0;
  if (!hasCustomerCode || !hasAccessCode) flags.push("missing_code");
  if (!customer.date_of_birth) flags.push("missing_dob");
  if ((directory || []).some((other) => isPossibleDuplicate(customer, other))) {
    flags.push("possible_duplicate");
  }
  return flags;
}
