import { supabase } from "../infrastructure/supabaseClient";

export function adminApiUrl(path, base = import.meta.env.VITE_API_URL || "") {
  const root = String(base || "").replace(/\/$/, "");
  return `${root}/api/admin${path}`;
}

export function formatAdminError(err, t) {
  const code = err?.code || "request_failed";
  const friendly = t?.errors?.[code];
  const detail = err?.detail && err.detail !== code ? err.detail : "";
  if (friendly && detail) return `${friendly} (${detail})`;
  if (friendly) return friendly;
  if (detail) return `${code}: ${detail}`;
  return code;
}

export async function adminFetch(path, options = {}) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) {
    const error = new Error("signin_required");
    error.code = "signin_required";
    throw error;
  }

  const isForm = options.body instanceof FormData;
  const response = await fetch(adminApiUrl(path), {
    method: options.method || "GET",
    body: options.body,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(isForm ? {} : { "Content-Type": "application/json" }),
      ...(options.headers || {}),
    },
  });
  const text = await response.text();
  let payload = {};
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = { message: text.slice(0, 300) };
    }
  }
  if (!response.ok) {
    const code = payload.error || "request_failed";
    const detail = payload.message && payload.message !== code
      ? payload.message
      : payload.error
        ? ""
        : `HTTP ${response.status}${text ? `: ${text.slice(0, 180)}` : ""}`;
    const error = new Error(detail ? `${code}: ${detail}` : code);
    error.code = code;
    error.detail = detail;
    throw error;
  }
  return payload;
}
