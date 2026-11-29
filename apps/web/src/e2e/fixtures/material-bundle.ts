import { writeFile } from "node:fs/promises";
import { crc32, deflateRawSync } from "node:zlib";

export interface MaterialBundleFile {
  name: string;
  body: string | Buffer;
}

/** 1×1 PNG so the poster is a real image the browser can paint. */
export const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

const u16 = (value: number): Buffer => {
  const buf = Buffer.alloc(2);
  buf.writeUInt16LE(value);
  return buf;
};

const u32 = (value: number): Buffer => {
  const buf = Buffer.alloc(4);
  buf.writeUInt32LE(value);
  return buf;
};

/** Minimal deflate zip. The app's unpacker does not use a zip library. */
const makeZip = (files: MaterialBundleFile[]): Buffer => {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const file of files) {
    const body = typeof file.body === "string" ? Buffer.from(file.body) : file.body;
    const compressed = deflateRawSync(body);
    const name = Buffer.from(file.name);
    const local = Buffer.concat([
      u32(0x04034b50),
      u16(20),
      u16(0),
      u16(8),
      u16(0),
      u16(0),
      u32(crc32(body) >>> 0),
      u32(compressed.length),
      u32(body.length),
      u16(name.length),
      u16(0),
      name,
      compressed,
    ]);
    const central = Buffer.concat([
      u32(0x02014b50),
      u16(20),
      u16(20),
      u16(0),
      u16(8),
      u16(0),
      u16(0),
      u32(crc32(body) >>> 0),
      u32(compressed.length),
      u32(body.length),
      u16(name.length),
      u16(0),
      u16(0),
      u16(0),
      u16(0),
      u32(0),
      u32(offset),
      name,
    ]);
    locals.push(local);
    centrals.push(central);
    offset += local.length;
  }
  const centralDir = Buffer.concat(centrals);
  const eocd = Buffer.concat([
    u32(0x06054b50),
    u16(0),
    u16(0),
    u16(files.length),
    u16(files.length),
    u32(centralDir.length),
    u32(offset),
    u16(0),
  ]);
  return Buffer.concat([...locals, centralDir, eocd]);
};

export const writeMaterialBundle = async (
  filePath: string,
  files: MaterialBundleFile[],
): Promise<void> => {
  await writeFile(filePath, makeZip(files));
};
