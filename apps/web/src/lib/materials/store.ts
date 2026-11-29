import {
  categories,
  subcategories,
  teachingMaterialVersions,
  teachingMaterials,
  type TeachingMaterialKind,
  type TeachingMaterialStatus,
} from "@oku/db";
import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { deletePrefix, uploadObject } from "@/lib/storage";
import { snapshotMaterialCards, type SnapshotCandidate } from "./catalog";
import type {
  GroundingMaterialCard,
  MaterialAdminRow,
  MaterialPlayback,
  MaterialRef,
  MaterialSearchHit,
} from "./types";
import { TEACHING_MATERIAL_KINDS } from "./types";
import { materialEntryKey, objectPublicUrl } from "./urls";
import { unpackMaterialZip } from "./zip";

export interface MaterialSearchQuery {
  q?: string;
  kind?: string;
  language?: string;
  grade?: number | null;
  topic?: string;
}

const isKind = (value: string): value is TeachingMaterialKind =>
  (TEACHING_MATERIAL_KINDS as readonly string[]).includes(value);

export const parseMaterialPins = (raw: unknown): MaterialRef[] => {
  if (!Array.isArray(raw)) return [];
  const pins: MaterialRef[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const materialId = typeof record.materialId === "string" ? record.materialId : "";
    const version = typeof record.version === "number" ? record.version : Number(record.version);
    if (!/^[0-9a-f-]{36}$/i.test(materialId)) continue;
    if (!Number.isInteger(version) || version < 1) continue;
    pins.push({ materialId, version });
    if (pins.length >= 12) break;
  }
  return pins;
};

const contentTypeForName = (name: string): string => {
  if (name.endsWith(".html")) return "text/html; charset=utf-8";
  if (name.endsWith(".css")) return "text/css; charset=utf-8";
  if (name.endsWith(".js") || name.endsWith(".mjs")) return "text/javascript; charset=utf-8";
  if (name.endsWith(".json")) return "application/json";
  if (name.endsWith(".svg")) return "image/svg+xml";
  if (name.endsWith(".png")) return "image/png";
  if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "image/jpeg";
  if (name.endsWith(".webp")) return "image/webp";
  if (name.endsWith(".gif")) return "image/gif";
  if (name.endsWith(".woff2")) return "font/woff2";
  if (name.endsWith(".glb")) return "model/gltf-binary";
  if (name.endsWith(".gltf")) return "model/gltf+json";
  if (name.endsWith(".wasm")) return "application/wasm";
  if (name.endsWith(".mp3")) return "audio/mpeg";
  return "application/octet-stream";
};

interface VersionRow {
  materialId: string;
  version: number;
  storagePrefix: string;
  posterKey: string;
}

const latestByMaterial = (versions: VersionRow[]): Map<string, VersionRow> => {
  const map = new Map<string, VersionRow>();
  for (const version of versions) {
    const current = map.get(version.materialId);
    if (!current || version.version > current.version) {
      map.set(version.materialId, version);
    }
  }
  return map;
};

const materialShelf = () => {
  const db = getDb();
  return db
    .select({
      material: teachingMaterials,
      categoryName: categories.name,
      subcategoryName: subcategories.name,
    })
    .from(teachingMaterials)
    .leftJoin(categories, eq(teachingMaterials.categoryId, categories.id))
    .leftJoin(subcategories, eq(teachingMaterials.subcategoryId, subcategories.id));
};

export const searchPublishedMaterials = async (
  query: MaterialSearchQuery,
): Promise<MaterialSearchHit[]> => {
  const db = getDb();
  const filters = [eq(teachingMaterials.status, "published")];
  if (query.language) filters.push(eq(teachingMaterials.language, query.language));
  if (query.kind && isKind(query.kind)) {
    filters.push(eq(teachingMaterials.kind, query.kind));
  }
  if (typeof query.grade === "number" && Number.isFinite(query.grade)) {
    filters.push(eq(teachingMaterials.grade, query.grade));
  }

  const rows = await materialShelf()
    .where(and(...filters))
    .orderBy(desc(teachingMaterials.updatedAt));

  if (rows.length === 0) return [];
  const versions = await db
    .select({
      materialId: teachingMaterialVersions.materialId,
      version: teachingMaterialVersions.version,
      storagePrefix: teachingMaterialVersions.storagePrefix,
      posterKey: teachingMaterialVersions.posterKey,
    })
    .from(teachingMaterialVersions)
    .where(
      inArray(
        teachingMaterialVersions.materialId,
        rows.map((row) => row.material.id),
      ),
    );
  const latest = latestByMaterial(versions);
  const needle = (query.q ?? "").trim().toLowerCase();
  const topic = (query.topic ?? "").trim().toLowerCase();

  return rows.flatMap((row) => {
    const material = row.material;
    const version = latest.get(material.id);
    if (!version) return [];
    const topics = material.topics ?? [];
    if (topic && !topics.some((item) => item.toLowerCase() === topic)) return [];
    if (needle) {
      const haystack = `${material.name} ${material.description} ${topics.join(" ")} ${row.categoryName ?? ""} ${row.subcategoryName ?? ""}`.toLowerCase();
      if (!haystack.includes(needle)) return [];
    }
    return [
      {
        id: material.id,
        name: material.name,
        description: material.description,
        kind: material.kind,
        language: material.language,
        grade: material.grade,
        topics,
        posterUrl: objectPublicUrl(version.posterKey),
        latestVersion: version.version,
        categoryId: material.categoryId,
        subcategoryId: material.subcategoryId,
        categoryName: row.categoryName,
        subcategoryName: row.subcategoryName,
      },
    ];
  });
};

export const listAdminMaterials = async (): Promise<MaterialAdminRow[]> => {
  const rows = await materialShelf().orderBy(desc(teachingMaterials.updatedAt));
  if (rows.length === 0) return [];
  const db = getDb();
  const versions = await db
    .select({
      materialId: teachingMaterialVersions.materialId,
      version: teachingMaterialVersions.version,
      storagePrefix: teachingMaterialVersions.storagePrefix,
      posterKey: teachingMaterialVersions.posterKey,
    })
    .from(teachingMaterialVersions)
    .where(
      inArray(
        teachingMaterialVersions.materialId,
        rows.map((row) => row.material.id),
      ),
    );
  const latest = latestByMaterial(versions);
  return rows.map((row) => {
    const material = row.material;
    const version = latest.get(material.id);
    return {
      id: material.id,
      name: material.name,
      description: material.description,
      kind: material.kind,
      language: material.language,
      grade: material.grade,
      topics: material.topics ?? [],
      status: material.status,
      latestVersion: version?.version ?? null,
      posterUrl: version ? objectPublicUrl(version.posterKey) : null,
      entryUrl: version
        ? objectPublicUrl(materialEntryKey(version.storagePrefix))
        : null,
      updatedAt: material.updatedAt.toISOString(),
      categoryId: material.categoryId,
      subcategoryId: material.subcategoryId,
      categoryName: row.categoryName,
      subcategoryName: row.subcategoryName,
    };
  });
};

export interface MaterialMetadataInput {
  name: string;
  description: string;
  kind: TeachingMaterialKind;
  language: string;
  grade: number | null;
  topics: string[];
  categoryId: string | null;
  subcategoryId: string | null;
}

const cleanTopics = (topics: string[]): string[] => {
  const next: string[] = [];
  for (const topic of topics) {
    const trimmed = topic.trim();
    if (!trimmed || trimmed.length > 40) continue;
    if (next.some((item) => item.toLowerCase() === trimmed.toLowerCase())) continue;
    next.push(trimmed);
    if (next.length >= 8) break;
  }
  return next;
};

export const createMaterial = async (
  input: MaterialMetadataInput,
  zip: Buffer | null,
): Promise<string> => {
  const db = getDb();
  const [row] = await db
    .insert(teachingMaterials)
    .values({
      name: input.name,
      description: input.description,
      kind: input.kind,
      language: input.language,
      grade: input.grade,
      topics: cleanTopics(input.topics),
      categoryId: input.categoryId,
      subcategoryId: input.subcategoryId,
      status: "draft",
    })
    .returning({ id: teachingMaterials.id });
  if (!row) throw new Error("Could not create material");
  if (zip) {
    await addMaterialVersion(row.id, zip);
  }
  return row.id;
};

export const addMaterialVersion = async (
  materialId: string,
  zip: Buffer,
): Promise<number> => {
  const unpacked = unpackMaterialZip(zip);
  const db = getDb();
  const existing = await db
    .select({ version: teachingMaterialVersions.version })
    .from(teachingMaterialVersions)
    .where(eq(teachingMaterialVersions.materialId, materialId))
    .orderBy(desc(teachingMaterialVersions.version))
    .limit(1);
  const version = (existing[0]?.version ?? 0) + 1;
  const prefix = `materials/${materialId}/v${version}`;
  for (const [name, body] of unpacked.files) {
    await uploadObject({
      key: `${prefix}/${name}`,
      body,
      contentType: contentTypeForName(name),
    });
  }
  await db.insert(teachingMaterialVersions).values({
    materialId,
    version,
    format: "html_bundle",
    storagePrefix: `${prefix}/`,
    posterKey: `${prefix}/${unpacked.posterName}`,
    byteSize: unpacked.byteSize,
  });
  await db
    .update(teachingMaterials)
    .set({ updatedAt: new Date() })
    .where(eq(teachingMaterials.id, materialId));
  return version;
};

export const updateMaterialMetadata = async (
  materialId: string,
  input: MaterialMetadataInput,
): Promise<void> => {
  const db = getDb();
  await db
    .update(teachingMaterials)
    .set({
      name: input.name,
      description: input.description,
      kind: input.kind,
      language: input.language,
      grade: input.grade,
      topics: cleanTopics(input.topics),
      categoryId: input.categoryId,
      subcategoryId: input.subcategoryId,
      updatedAt: new Date(),
    })
    .where(eq(teachingMaterials.id, materialId));
};

export const setMaterialStatus = async (
  materialId: string,
  status: TeachingMaterialStatus,
): Promise<{ error?: string }> => {
  const db = getDb();
  if (status === "published") {
    const versions = await db
      .select({ id: teachingMaterialVersions.id })
      .from(teachingMaterialVersions)
      .where(eq(teachingMaterialVersions.materialId, materialId))
      .limit(1);
    if (versions.length === 0) {
      return { error: "Upload a bundle before publishing" };
    }
  }
  await db
    .update(teachingMaterials)
    .set({ status, updatedAt: new Date() })
    .where(eq(teachingMaterials.id, materialId));
  return {};
};

const toCandidate = (
  row: {
    id: string;
    name: string;
    description: string;
    kind: TeachingMaterialKind;
    language: string;
    grade: number | null;
    topics: string[] | null;
    status: TeachingMaterialStatus;
  },
  version: number,
): SnapshotCandidate => ({
  id: row.id,
  name: row.name,
  description: row.description,
  kind: row.kind,
  language: row.language,
  grade: row.grade,
  topics: row.topics ?? [],
  status: row.status,
  version,
});

export const buildMaterialSnapshot = async (input: {
  pins: MaterialRef[];
  language: string;
  grade: number | null;
  queryText: string;
}): Promise<GroundingMaterialCard[]> => {
  const db = getDb();
  const publishedRows = await db
    .select()
    .from(teachingMaterials)
    .where(
      and(
        eq(teachingMaterials.status, "published"),
        eq(teachingMaterials.language, input.language),
      ),
    );
  const pinIds = [...new Set(input.pins.map((pin) => pin.materialId))];
  const pinRows = pinIds.length
    ? await db
        .select()
        .from(teachingMaterials)
        .where(inArray(teachingMaterials.id, pinIds))
    : [];
  const ids = [...new Set([...publishedRows.map((row) => row.id), ...pinIds])];
  if (ids.length === 0) return [];
  const versions = await db
    .select()
    .from(teachingMaterialVersions)
    .where(inArray(teachingMaterialVersions.materialId, ids));

  const published: SnapshotCandidate[] = [];
  for (const row of publishedRows) {
    const latest = versions
      .filter((version) => version.materialId === row.id)
      .sort((left, right) => right.version - left.version)[0];
    if (!latest) continue;
    published.push(toCandidate(row, latest.version));
  }

  const resolvedPins: SnapshotCandidate[] = [];
  for (const pin of input.pins) {
    const row = pinRows.find((item) => item.id === pin.materialId);
    const version = versions.find(
      (item) => item.materialId === pin.materialId && item.version === pin.version,
    );
    if (!row || !version) continue;
    resolvedPins.push(toCandidate(row, version.version));
  }

  return snapshotMaterialCards({
    pins: input.pins,
    pinRows: resolvedPins,
    published,
    language: input.language,
    grade: input.grade,
    queryText: input.queryText,
  });
};

export const resolveMaterialPlaybacks = async (
  refs: MaterialRef[],
): Promise<MaterialPlayback[]> => {
  if (refs.length === 0) return [];
  const db = getDb();
  const ids = [...new Set(refs.map((ref) => ref.materialId))];
  const rows = await db
    .select()
    .from(teachingMaterials)
    .where(inArray(teachingMaterials.id, ids));
  const versions = await db
    .select()
    .from(teachingMaterialVersions)
    .where(inArray(teachingMaterialVersions.materialId, ids));
  const latest = new Map<string, number>();
  for (const version of versions) {
    latest.set(
      version.materialId,
      Math.max(latest.get(version.materialId) ?? 0, version.version),
    );
  }
  const playbacks: MaterialPlayback[] = [];
  for (const ref of refs) {
    const row = rows.find((item) => item.id === ref.materialId);
    const version = versions.find(
      (item) => item.materialId === ref.materialId && item.version === ref.version,
    );
    if (!row || !version) continue;
    playbacks.push({
      materialId: row.id,
      version: version.version,
      name: row.name,
      description: row.description,
      kind: row.kind,
      status: row.status,
      posterUrl: objectPublicUrl(version.posterKey),
      entryUrl: objectPublicUrl(materialEntryKey(version.storagePrefix)),
      latestVersion: latest.get(row.id) ?? version.version,
    });
  }
  return playbacks;
};

export const deleteMaterial = async (materialId: string): Promise<boolean> => {
  const db = getDb();
  const [row] = await db
    .delete(teachingMaterials)
    .where(eq(teachingMaterials.id, materialId))
    .returning({ id: teachingMaterials.id });
  if (!row) return false;
  await deletePrefix(`materials/${materialId}`).catch(() => undefined);
  return true;
};

export const getMaterialBundle = async (
  materialId: string,
): Promise<{ status: TeachingMaterialStatus; storagePrefix: string | null } | null> => {
  const db = getDb();
  const materialPromise = db
    .select({ status: teachingMaterials.status })
    .from(teachingMaterials)
    .where(eq(teachingMaterials.id, materialId))
    .limit(1);
  const versionPromise = db
    .select({ storagePrefix: teachingMaterialVersions.storagePrefix })
    .from(teachingMaterialVersions)
    .where(eq(teachingMaterialVersions.materialId, materialId))
    .orderBy(desc(teachingMaterialVersions.version))
    .limit(1);
  const [[row], [version]] = await Promise.all([materialPromise, versionPromise]);
  if (!row) return null;
  return {
    status: row.status,
    storagePrefix: version?.storagePrefix ?? null,
  };
};
