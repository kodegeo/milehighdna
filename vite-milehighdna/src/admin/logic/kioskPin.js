import { randomBytes, scryptSync, timingSafeEqual } from "crypto";

export function pinIsValid(pin) {
  return /^\d{4,8}$/.test(String(pin || ""));
}

export function hashPin(pin) {
  if (!pinIsValid(pin)) throw new Error("pin_invalid");
  const salt = randomBytes(16).toString("base64url");
  const hash = scryptSync(String(pin), salt, 32).toString("base64url");
  return `scrypt$${salt}$${hash}`;
}

export function verifyPin(pin, stored) {
  const [kind, salt, hash] = String(stored || "").split("$");
  if (kind !== "scrypt" || !salt || !hash || !pinIsValid(pin)) return false;
  const next = scryptSync(String(pin), salt, 32);
  const previous = Buffer.from(hash, "base64url");
  if (next.length !== previous.length) return false;
  return timingSafeEqual(next, previous);
}
