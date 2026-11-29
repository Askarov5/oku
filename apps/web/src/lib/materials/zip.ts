import { inflateRawSync } from "node:zlib";

export const ZIP_MAX_BYTES = 20 * 1024 * 1024;
export const ZIP_FILE_MAX_BYTES = 8 * 1024 * 1024;
export const ZIP_TOTAL_MAX_BYTES = 40 * 1024 * 1024;

const ALLOWED_EXTENSIONS = new Set([
  "html",
  "css",
  "js",
  "mjs",
  "json",
  "svg",
  "png",
  "jpg",
  "jpeg",
  "webp",
  "gif",
  "woff2",
  "glb",
  "gltf",
  "wasm",
  "mp3",
]);

export interface UnpackedBundle {
  files: Map<string, Buffer>;
  posterName: "poster.webp" | "poster.png";
  byteSize: number;
}

const extensionOf = (path: string): string => {
  const dot = path.lastIndexOf(".");
  if (dot < 0) return "";
  return path.slice(dot + 1).toLowerCase();
};

const readU16 = (buf: Buffer, offset: number): number => buf.readUInt16LE(offset);
const readU32 = (buf: Buffer, offset: number): number => buf.readUInt32LE(offset);

const findEocd = (buf: Buffer): number => {
  const min = Math.max(0, buf.length - (65535 + 22));
  for (let offset = buf.length - 22; offset >= min; offset -= 1) {
    if (buf.readUInt32LE(offset) === 0x06054b50) return offset;
  }
  return -1;
};

const stripSingleRoot = (paths: string[]): string[] => {
  if (paths.some((path) => path === "index.html")) return paths;
  const first = paths[0];
  if (!first) return paths;
  const slash = first.indexOf("/");
  if (slash <= 0) return paths;
  const root = first.slice(0, slash + 1);
  if (!paths.every((path) => path.startsWith(root))) return paths;
  return paths.map((path) => path.slice(root.length));
};

/**
 * Unpack a teaching-material zip. Requires index.html and a poster at the
 * bundle root (a single wrapping folder is stripped).
 */
export const unpackMaterialZip = (bytes: Buffer): UnpackedBundle => {
  if (bytes.length === 0) {
    throw new Error("Zip is empty");
  }
  if (bytes.length > ZIP_MAX_BYTES) {
    throw new Error("Zip is too large");
  }

  const eocd = findEocd(bytes);
  if (eocd < 0) throw new Error("Zip is missing a central directory");

  const entryCount = readU16(bytes, eocd + 10);
  let cursor = readU32(bytes, eocd + 16);
  const rawEntries: Array<{ name: string; method: number; compressed: number; uncompressed: number; localOffset: number }> = [];

  for (let index = 0; index < entryCount; index += 1) {
    if (cursor + 46 > bytes.length) throw new Error("Zip central directory is truncated");
    if (readU32(bytes, cursor) !== 0x02014b50) {
      throw new Error("Zip central directory is invalid");
    }
    const flags = readU16(bytes, cursor + 8);
    if ((flags & 0x1) !== 0) throw new Error("Encrypted zip entries are not allowed");
    const method = readU16(bytes, cursor + 10);
    const compressed = readU32(bytes, cursor + 20);
    const uncompressed = readU32(bytes, cursor + 24);
    const nameLen = readU16(bytes, cursor + 28);
    const extraLen = readU16(bytes, cursor + 30);
    const commentLen = readU16(bytes, cursor + 32);
    const localOffset = readU32(bytes, cursor + 42);
    const name = bytes.toString("utf8", cursor + 46, cursor + 46 + nameLen);
    cursor += 46 + nameLen + extraLen + commentLen;
    if (name.endsWith("/")) continue;
    rawEntries.push({ name, method, compressed, uncompressed, localOffset });
  }

  const renamed = stripSingleRoot(rawEntries.map((entry) => entry.name.replace(/\\/g, "/")));
  const files = new Map<string, Buffer>();
  let total = 0;

  rawEntries.forEach((entry, index) => {
    const name = renamed[index] ?? entry.name;
    const normalized = name.replace(/\\/g, "/").replace(/^\/+/, "");
    if (
      normalized.length === 0 ||
      normalized.includes("\0") ||
      normalized.split("/").some((part) => part === ".." || part === ".")
    ) {
      throw new Error("Zip contains an unsafe path");
    }
    const ext = extensionOf(normalized);
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      throw new Error(`Zip contains a file type that is not allowed (${ext || "none"})`);
    }
    if (entry.uncompressed > ZIP_FILE_MAX_BYTES || entry.compressed > ZIP_FILE_MAX_BYTES) {
      throw new Error("A file in the zip is too large");
    }
    if (entry.method !== 0 && entry.method !== 8) {
      throw new Error("Zip compression is not supported");
    }

    const local = entry.localOffset;
    if (local + 30 > bytes.length || readU32(bytes, local) !== 0x04034b50) {
      throw new Error("Zip local header is missing");
    }
    const localNameLen = readU16(bytes, local + 26);
    const localExtraLen = readU16(bytes, local + 28);
    const dataStart = local + 30 + localNameLen + localExtraLen;
    const dataEnd = dataStart + entry.compressed;
    if (dataEnd > bytes.length) throw new Error("Zip entry is truncated");
    const compressedBytes = bytes.subarray(dataStart, dataEnd);
    const body =
      entry.method === 0
        ? Buffer.from(compressedBytes)
        : Buffer.from(inflateRawSync(compressedBytes));
    if (body.length !== entry.uncompressed && entry.uncompressed !== 0) {
      throw new Error("Zip entry size does not match");
    }
    if (body.length > ZIP_FILE_MAX_BYTES) {
      throw new Error("A file in the zip is too large");
    }
    total += body.length;
    if (total > ZIP_TOTAL_MAX_BYTES) throw new Error("Unpacked material is too large");
    files.set(normalized, body);
  });

  if (!files.has("index.html")) {
    throw new Error("Zip must include index.html");
  }
  const posterName = files.has("poster.webp")
    ? "poster.webp"
    : files.has("poster.png")
      ? "poster.png"
      : null;
  if (!posterName) {
    throw new Error("Zip must include poster.webp or poster.png");
  }

  return { files, posterName, byteSize: total };
};
