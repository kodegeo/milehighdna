export function staffErrorMessage(err, errors = {}) {
  const code = err?.code || "request_failed";
  const detail = err?.detail && err.detail !== code ? err.detail : "";
  if (detail) console.error(code, detail);
  return errors[code] || errors.request_failed || "Something went wrong. Please try again.";
}
