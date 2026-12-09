import { readFileSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";

const formsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../src/forms");
const TEMPLATE_IDS = ["standard-en", "children-en", "standard-es", "children-es"];

export function templateVersionNumber(version) {
  if (Number.isInteger(version) && version > 0) return version;
  const digits = String(version ?? "").replace(/\D/g, "");
  const value = Number(digits);
  if (Number.isInteger(value) && value > 0 && value <= 2147483647) return value;
  return 1;
}

export function loadTemplate(templateId) {
  if (!TEMPLATE_IDS.includes(templateId)) return null;
  const raw = readFileSync(path.join(formsDir, `${templateId}.json`), "utf8");
  return JSON.parse(raw);
}
