import { deflateRawSync, crc32 } from "node:zlib";
import { describe, expect, it } from "vitest";
import { unpackMaterialZip } from "./zip";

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

/** Minimal zip (deflate) so tests do not depend on a zip library. */
const makeZip = (
  files: Array<{ name: string; body: Buffer }>,
): Buffer => {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const file of files) {
    const compressed = deflateRawSync(file.body);
    const name = Buffer.from(file.name);
    const local = Buffer.concat([
      u32(0x04034b50),
      u16(20),
      u16(0),
      u16(8),
      u16(0),
      u16(0),
      u32(crc32(file.body) >>> 0),
      u32(compressed.length),
      u32(file.body.length),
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
      u32(crc32(file.body) >>> 0),
      u32(compressed.length),
      u32(file.body.length),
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

const html = Buffer.from("<!doctype html><title>Kick</title>");
const poster = Buffer.from("png");

describe("unpackMaterialZip", () => {
  it("unpacks index.html and a poster", () => {
    const zip = makeZip([
      { name: "index.html", body: html },
      { name: "poster.webp", body: poster },
      { name: "assets/main.js", body: Buffer.from("console.log(1)") },
    ]);
    const unpacked = unpackMaterialZip(zip);
    expect(unpacked.files.get("index.html")?.toString()).toContain("Kick");
    expect(unpacked.posterName).toBe("poster.webp");
    expect(unpacked.files.has("assets/main.js")).toBe(true);
  });

  it("strips a single wrapping folder", () => {
    const zip = makeZip([
      { name: "bundle/index.html", body: html },
      { name: "bundle/poster.png", body: poster },
    ]);
    const unpacked = unpackMaterialZip(zip);
    expect(unpacked.files.has("index.html")).toBe(true);
    expect(unpacked.posterName).toBe("poster.png");
  });

  it("rejects a path that climbs out of the bundle", () => {
    const zip = makeZip([
      { name: "../index.html", body: html },
      { name: "poster.webp", body: poster },
    ]);
    expect(() => unpackMaterialZip(zip)).toThrow(/unsafe path/);
  });

  it("rejects a zip with no index.html", () => {
    const zip = makeZip([{ name: "poster.webp", body: poster }]);
    expect(() => unpackMaterialZip(zip)).toThrow(/index.html/);
  });

  it("rejects a disallowed extension", () => {
    const zip = makeZip([
      { name: "index.html", body: html },
      { name: "poster.webp", body: poster },
      { name: "notes.exe", body: Buffer.from("nope") },
    ]);
    expect(() => unpackMaterialZip(zip)).toThrow(/not allowed/);
  });
});
