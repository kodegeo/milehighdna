export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

const MIME_EXTENSIONS = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
};

export function extensionForMime(mimeType) {
  return MIME_EXTENSIONS[mimeType] || null;
}

export function isAllowedUpload(mimeType, byteSize) {
  if (!extensionForMime(mimeType)) return "file_type";
  if (!Number.isFinite(byteSize) || byteSize <= 0) return "file_empty";
  if (byteSize > MAX_UPLOAD_BYTES) return "file_too_large";
  return null;
}

export function isHeicFile(file) {
  const name = String(file?.name || "").toLowerCase();
  const type = String(file?.type || "").toLowerCase();
  return type === "image/heic" || type === "image/heif" || name.endsWith(".heic") || name.endsWith(".heif");
}
