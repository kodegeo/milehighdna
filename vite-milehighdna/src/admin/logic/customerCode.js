export function formatCustomerCode(year, sequence) {
  const codeYear = Number(year);
  const issued = Number(sequence);
  if (!Number.isInteger(codeYear) || codeYear < 2000 || codeYear > 9999) {
    throw new Error("year_invalid");
  }
  if (!Number.isInteger(issued) || issued < 1) {
    throw new Error("sequence_invalid");
  }
  return `MH-${codeYear}-${String(issued).padStart(4, "0")}`;
}

export function allocateCustomerCodes(year, count, start = 0) {
  const total = Number(count);
  if (!Number.isInteger(total) || total < 1) throw new Error("count_invalid");
  return Array.from({ length: total }, (_, index) => formatCustomerCode(year, start + index + 1));
}

export function customerSearchText(customer) {
  return [
    customer?.first_name,
    customer?.last_name,
    customer?.email,
    customer?.phone,
    customer?.customer_code,
    customer?.external_case_number,
  ].join(" ").toLowerCase();
}

export function denverStamp(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Denver",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const value = (type) => parts.find((part) => part.type === type)?.value || "";
  return `${value("year")}${value("month")}${value("day")}`;
}

export function resultStorageName({ customerCode, testType, stamp, documentId, version = 1, extension = "pdf" }) {
  const code = String(customerCode || "").trim();
  const type = String(testType || "result").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "result";
  const day = String(stamp || "");
  const id = String(documentId || "").trim();
  const ext = String(extension || "pdf").replace(/^\./, "");
  if (!code || !id) throw new Error("name_incomplete");
  if (!/^\d{8}$/.test(day)) throw new Error("stamp_invalid");
  if (!/^[a-z0-9]+$/.test(ext)) throw new Error("extension_invalid");
  const versionSuffix = Number(version) > 1 ? `_v${Number(version)}` : "";
  return `${code}_${type}_${day}_${id}${versionSuffix}.${ext}`;
}
