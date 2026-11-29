/**
 * A sandboxed iframe has an opaque origin, so `'self'` does not match the
 * bundle's own script and style URLs. The serving origin is listed beside it.
 */
export const materialHtmlCsp = (origin?: string): string => {
  const host = origin?.trim() ?? "";
  const self = host ? `'self' ${host}` : "'self'";
  return [
    "default-src 'none'",
    `script-src ${self}`,
    `style-src ${self} 'unsafe-inline'`,
    `img-src ${self} data: blob:`,
    `media-src ${self}`,
    `font-src ${self}`,
    `connect-src ${self}`,
    `worker-src ${self} blob:`,
    "frame-ancestors 'self'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join("; ");
};

export const contentTypeForKey = (key: string): string => {
  const lower = key.toLowerCase();
  if (lower.endsWith(".html") || lower.endsWith(".htm")) return "text/html; charset=utf-8";
  if (lower.endsWith(".css")) return "text/css; charset=utf-8";
  if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "text/javascript; charset=utf-8";
  if (lower.endsWith(".json")) return "application/json";
  if (lower.endsWith(".svg")) return "image/svg+xml";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  if (lower.endsWith(".woff2")) return "font/woff2";
  if (lower.endsWith(".glb")) return "model/gltf-binary";
  if (lower.endsWith(".gltf")) return "model/gltf+json";
  if (lower.endsWith(".wasm")) return "application/wasm";
  if (lower.endsWith(".mp3")) return "audio/mpeg";
  if (lower.endsWith(".pdf")) return "application/pdf";
  return "application/octet-stream";
};

export const mediaHeadersForKey = (
  key: string,
  origin?: string,
): Record<string, string> => {
  const headers: Record<string, string> = {
    "Content-Type": contentTypeForKey(key),
    "Cache-Control": "public, max-age=3600",
    "X-Content-Type-Options": "nosniff",
  };
  if (key.startsWith("materials/")) {
    headers["Access-Control-Allow-Origin"] = "*";
    if (key.toLowerCase().endsWith("/index.html") || key.toLowerCase().endsWith(".html")) {
      headers["Content-Security-Policy"] = materialHtmlCsp(origin);
    }
  }
  return headers;
};
