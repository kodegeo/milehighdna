import heic2any from "heic2any";
import { isHeicFile } from "./logic/files";

export async function prepareUploadFile(file) {
  if (!file || !isHeicFile(file)) return file;
  const converted = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.8 });
  const blob = Array.isArray(converted) ? converted[0] : converted;
  const name = file.name.replace(/\.(heic|heif)$/i, ".jpg");
  return new File([blob], name, { type: "image/jpeg" });
}
