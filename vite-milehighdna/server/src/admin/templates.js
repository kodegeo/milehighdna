import { readFileSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";

const formsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../src/forms");
const TEMPLATE_IDS = ["standard-en", "children-en", "standard-es", "children-es"];

export function loadTemplate(templateId) {
  if (!TEMPLATE_IDS.includes(templateId)) return null;
  const raw = readFileSync(path.join(formsDir, `${templateId}.json`), "utf8");
  return JSON.parse(raw);
}
