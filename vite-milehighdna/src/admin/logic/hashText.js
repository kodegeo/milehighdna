import { createHash } from "crypto";

export function hashText(text) {
  return createHash("sha256").update(String(text), "utf8").digest("hex");
}
