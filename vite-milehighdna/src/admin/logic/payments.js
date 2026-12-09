const METHODS = ["cash", "card", "check", "other"];
const STATUSES = ["paid", "refunded", "partial"];

export function dollarsToCents(value) {
  const text = String(value ?? "").trim();
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return { error: "amount_invalid" };
  const cents = Math.round(Number(text) * 100);
  if (!Number.isInteger(cents) || cents <= 0 || cents > 100000000) return { error: "amount_invalid" };
  return { cents };
}

export function formatUsd(cents, language = "en") {
  const amount = Number(cents) / 100;
  const locale = language === "es" ? "es-MX" : "en-US";
  return new Intl.NumberFormat(locale, { style: "currency", currency: "USD" }).format(amount);
}

export function moneyReceivedCents(payments) {
  return (payments || []).reduce((sum, row) => {
    const cents = Number(row.amount_cents) || 0;
    if (row.status === "refunded") return sum - cents;
    if (row.status === "paid" || row.status === "partial") return sum + cents;
    return sum;
  }, 0);
}

export function paymentStanding(payments) {
  const active = (payments || []).filter((row) => row.status === "paid" || row.status === "partial");
  if (!active.length) return "unpaid";
  if (active.some((row) => row.status === "partial")) return "partial";
  return "paid";
}

export function validatePaymentDraft(draft) {
  const errors = [];
  const amount = dollarsToCents(draft?.amount);
  if (amount.error) errors.push({ code: amount.error });
  if (!METHODS.includes(draft?.method)) errors.push({ code: "method_invalid" });
  if (!STATUSES.includes(draft?.status)) errors.push({ code: "status_invalid" });
  if (draft?.currency && draft.currency !== "USD") errors.push({ code: "currency_invalid" });
  if (draft?.paid_at && !/^\d{4}-\d{2}-\d{2}$/.test(String(draft.paid_at))) {
    errors.push({ code: "paid_at_invalid" });
  }
  return { errors, cents: amount.cents };
}
