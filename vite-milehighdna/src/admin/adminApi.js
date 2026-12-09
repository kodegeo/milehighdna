import { supabase } from "../infrastructure/supabaseClient";

export async function adminFetch(path, options = {}) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) {
    const error = new Error("signin_required");
    error.code = "signin_required";
    throw error;
  }

  const isForm = options.body instanceof FormData;
  const response = await fetch(`/api/admin${path}`, {
    method: options.method || "GET",
    body: options.body,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(isForm ? {} : { "Content-Type": "application/json" }),
      ...(options.headers || {}),
    },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.error || "request_failed");
    error.code = payload.error || "request_failed";
    throw error;
  }
  return payload;
}
