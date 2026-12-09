export function beginCustomerScreen(token) {
  sessionStorage.setItem("kioskToken", token);
  sessionStorage.setItem("kioskLock", "1");
}

export function endCustomerScreen() {
  sessionStorage.removeItem("kioskToken");
  sessionStorage.removeItem("kioskLock");
}

export function kioskLocked() {
  return sessionStorage.getItem("kioskLock") === "1";
}

function kioskApiUrl(path) {
  const root = String(import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
  return `${root}/api/kiosk${path}`;
}

export async function kioskFetch(path, body) {
  const response = await fetch(kioskApiUrl(path), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...(body || {}),
      token: sessionStorage.getItem("kioskToken") || "",
    }),
  });
  const text = await response.text();
  let payload = {};
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = { message: text.slice(0, 180) };
    }
  }
  if (!response.ok) {
    const error = new Error(payload.error || "request_failed");
    error.code = payload.error || "request_failed";
    throw error;
  }
  return payload;
}
