import { createHmac, timingSafeEqual } from "crypto";

export const KIOSK_TOKEN_MS = 15 * 60 * 1000;

function sign(data, secret) {
  return createHmac("sha256", secret).update(data).digest("base64url");
}

export function signKioskToken(payload, secret, now = Date.now()) {
  if (!secret) throw new Error("kiosk_secret_missing");
  const body = {
    consentId: payload.consentId,
    customerId: payload.customerId,
    staffUserId: payload.staffUserId,
    exp: now + KIOSK_TOKEN_MS,
  };
  const data = Buffer.from(JSON.stringify(body)).toString("base64url");
  return `${data}.${sign(data, secret)}`;
}

export function verifyKioskToken(token, secret, now = Date.now()) {
  if (!secret) return { error: "kiosk_secret_missing" };
  const [data, signature] = String(token || "").split(".");
  if (!data || !signature) return { error: "token_invalid" };
  const expected = sign(data, secret);
  const left = Buffer.from(signature);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return { error: "token_invalid" };
  let body;
  try {
    body = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
  } catch {
    return { error: "token_invalid" };
  }
  if (!body?.consentId || !body?.customerId || !body?.staffUserId || !body?.exp) return { error: "token_invalid" };
  if (Number(body.exp) <= now) return { error: "token_expired" };
  return { token: body };
}

export function tokenAllows(token, ids) {
  if (!token) return false;
  if (ids?.consentId && String(ids.consentId) !== String(token.consentId)) return false;
  if (ids?.customerId && String(ids.customerId) !== String(token.customerId)) return false;
  return true;
}
