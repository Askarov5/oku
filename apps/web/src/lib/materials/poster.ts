import { deflateSync } from "node:zlib";

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) {
    c = (c & 1) === 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

const crc32 = (bytes: Buffer): number => {
  let c = 0xffffffff;
  for (const byte of bytes) {
    c = (CRC_TABLE[(c ^ byte) & 0xff] ?? 0) ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
};

const chunk = (type: string, data: Buffer): Buffer => {
  const label = Buffer.from(type, "ascii");
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  label.copy(head, 4);
  const signed = Buffer.concat([label, data]);
  const tail = Buffer.alloc(4);
  tail.writeUInt32BE(crc32(signed), 0);
  return Buffer.concat([head, data, tail]);
};

export interface PosterColor {
  r: number;
  g: number;
  b: number;
}

/** Flat RGB poster. Glyphs stay off the image so Kyrgyz names are not drawn in a Latin bitmap. */
export const flatPosterPng = (
  color: PosterColor,
  width = 64,
  height = 36,
): Buffer => {
  const row = Buffer.alloc(1 + width * 3);
  for (let x = 0; x < width; x += 1) {
    const index = 1 + x * 3;
    row[index] = color.r;
    row[index + 1] = color.g;
    row[index + 2] = color.b;
  }
  const raw = Buffer.alloc(row.length * height);
  for (let y = 0; y < height; y += 1) {
    row.copy(raw, y * row.length);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
};
