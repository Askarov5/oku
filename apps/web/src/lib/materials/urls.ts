import { publicObjectUrl } from "@/lib/r2";

/** Public URL for an object key. Local storage stays on the app media route. */
export const objectPublicUrl = (key: string): string => {
  const driver = process.env.STORAGE_DRIVER ?? "local";
  if (driver === "local") {
    return `/api/media/${key}`;
  }
  return publicObjectUrl(key);
};

export const materialEntryKey = (storagePrefix: string): string => {
  const prefix = storagePrefix.replace(/\/$/, "");
  return `${prefix}/index.html`;
};
