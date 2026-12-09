const RESULT_WORDS = /\b(positive|negative|included|excluded|paternity|paternidad|resultado|result)\b/i;

export function buildResultEmail({ language, customerName, link, expiresOn }) {
  const spanish = language === "es";
  const subject = spanish
    ? "Mile High DNA Testing: documento disponible"
    : "Mile High DNA Testing: a document is available";
  const description = spanish
    ? "Hay un documento listo para usted. El enlace es privado y deja de funcionar en la fecha indicada."
    : "A document is ready for you. The link is private and stops working on the date shown.";
  const text = spanish
    ? `Hola ${customerName},\n\n${description}\n\n${link}\n\nEl enlace vence el ${expiresOn}.\n\nMile High DNA Testing`
    : `Hello ${customerName},\n\n${description}\n\n${link}\n\nThe link expires on ${expiresOn}.\n\nMile High DNA Testing`;
  return { subject, description, text };
}

export function subjectIsSafe(subject, { customerName = "", testType = "" } = {}) {
  const haystack = String(subject || "").toLowerCase();
  const name = String(customerName || "").trim().toLowerCase();
  const test = String(testType || "").trim().toLowerCase();
  if (!haystack) return false;
  if (name && haystack.includes(name)) return false;
  if (test && haystack.includes(test)) return false;
  if (RESULT_WORDS.test(subject)) return false;
  return true;
}
