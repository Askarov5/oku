import { materialJobs, type MaterialJobResultJson } from "@oku/db";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { deletePrefix, readLocalObject, uploadObject } from "@/lib/storage";
import { contentTypeForKey } from "./media";
import {
  addMaterialVersion,
  createMaterial,
  getMaterialBundle,
  setMaterialStatus,
  updateMaterialMetadata,
  type MaterialMetadataInput,
} from "./store";
import type { TeachingMaterialStatus } from "./types";
import { packWidgetZip, widgetPoster } from "./widget-files";
import { materialEntryKey, objectPublicUrl } from "./urls";
import { assembleWidgetHtml, extractWidgetSource } from "./widget-source";
import {
  isWidgetStyle,
  isWidgetTemplate,
  type WidgetStyleId,
  type WidgetTemplateKind,
} from "./widget-options";

export interface MaterialJobView {
  id: string;
  status: "queued" | "running" | "done" | "failed";
  error: string | null;
  previewUrl: string | null;
  name: string | null;
  description: string | null;
  topics: string[];
  kind: WidgetTemplateKind | null;
  style: WidgetStyleId | null;
  language: string | null;
  grade: number | null;
  markup: string | null;
  script: string | null;
}

const isWidgetLanguage = (value: string): value is "ky" | "ru" | "en" =>
  value === "ky" || value === "ru" || value === "en";

/** The model’s choice wins. The row values are only the placeholder from enqueue. */
const resolvedPaint = (
  result: MaterialJobResultJson | null,
  fallbackStyle: string,
  fallbackLanguage: string,
): { style: WidgetStyleId; language: string } | null => {
  const style =
    result?.style && isWidgetStyle(result.style)
      ? result.style
      : isWidgetStyle(fallbackStyle)
        ? fallbackStyle
        : null;
  const language =
    result?.language && isWidgetLanguage(result.language)
      ? result.language
      : isWidgetLanguage(fallbackLanguage)
        ? fallbackLanguage
        : null;
  if (!style || !language) return null;
  return { style, language };
};

const previewPrefixFor = (jobId: string): string => `materials/_preview/${jobId}`;

export const enqueueMaterialJob = async (input: {
  model: string;
  prompt: string;
  style: WidgetStyleId;
  language: string;
}): Promise<string> => {
  const db = getDb();
  const [row] = await db
    .insert(materialJobs)
    .values({
      model: input.model,
      prompt: input.prompt,
      style: input.style,
      language: input.language,
    })
    .returning({ id: materialJobs.id });
  if (!row) throw new Error("Could not queue the widget");
  return row.id;
};

const uploadPreview = async (
  jobId: string,
  style: WidgetStyleId,
  language: string,
  result: MaterialJobResultJson,
): Promise<string> => {
  const html = assembleWidgetHtml({ source: result, language, style });
  const script = result.script.trim();
  const poster = widgetPoster(style);
  const prefix = previewPrefixFor(jobId);
  const files = [
    { name: "index.html", body: Buffer.from(html, "utf8") },
    { name: "app.js", body: Buffer.from(script, "utf8") },
    { name: "poster.png", body: poster },
  ];
  await deletePrefix(prefix);
  await Promise.all(
    files.map((file) =>
      uploadObject({
        key: `${prefix}/${file.name}`,
        body: file.body,
        contentType: contentTypeForKey(`${prefix}/${file.name}`),
      }),
    ),
  );
  return prefix;
};

export const readMaterialJob = async (jobId: string): Promise<MaterialJobView | null> => {
  const db = getDb();
  const [job] = await db
    .select()
    .from(materialJobs)
    .where(eq(materialJobs.id, jobId))
    .limit(1);
  if (!job) return null;

  let previewPrefix = job.previewPrefix;
  let error = job.error;
  const result = job.result;
  const paint = resolvedPaint(result, job.style, job.language);
  const kind =
    result?.kind && isWidgetTemplate(result.kind) ? result.kind : null;
  const grade =
    typeof result?.grade === "number" &&
    Number.isInteger(result.grade) &&
    result.grade >= 1 &&
    result.grade <= 12
      ? result.grade
      : null;
  if (job.status === "done" && result && paint && !previewPrefix) {
    try {
      previewPrefix = await uploadPreview(jobId, paint.style, paint.language, result);
      await db
        .update(materialJobs)
        .set({
          previewPrefix,
          style: paint.style,
          language: paint.language,
          updatedAt: new Date(),
        })
        .where(eq(materialJobs.id, jobId));
    } catch (caught) {
      error = caught instanceof Error ? caught.message : "Could not preview the widget";
    }
  }

  return {
    id: job.id,
    status: error && job.status === "done" ? "failed" : job.status,
    error,
    previewUrl: previewPrefix
      ? objectPublicUrl(`${previewPrefix}/index.html`)
      : null,
    name: result?.name ?? null,
    description: result?.description ?? null,
    topics: result?.topics ?? [],
    kind,
    style: paint?.style ?? null,
    language: paint?.language ?? null,
    grade,
    markup: result?.markup ?? null,
    script: result?.script ?? null,
  };
};

export const discardMaterialPreview = async (jobId: string): Promise<void> => {
  const db = getDb();
  const [job] = await db
    .select({ previewPrefix: materialJobs.previewPrefix })
    .from(materialJobs)
    .where(eq(materialJobs.id, jobId))
    .limit(1);
  if (!job?.previewPrefix) return;
  await deletePrefix(job.previewPrefix);
  await db
    .update(materialJobs)
    .set({ previewPrefix: null, updatedAt: new Date() })
    .where(eq(materialJobs.id, jobId));
};

export interface SaveMaterialJobInput {
  jobId: string;
  metadata: MaterialMetadataInput;
  status: TeachingMaterialStatus;
  /** The corrected style. Falls back to the style the model returned. */
  style: WidgetStyleId | null;
  /** Set only when appending a version onto an existing draft. */
  draftId: string | null;
}

export const saveMaterialJob = async (
  input: SaveMaterialJobInput,
): Promise<string> => {
  const db = getDb();
  const [job] = await db
    .select()
    .from(materialJobs)
    .where(eq(materialJobs.id, input.jobId))
    .limit(1);
  if (!job || job.status !== "done" || !job.result) {
    throw new Error("Widget is not ready to save");
  }
  const paint = resolvedPaint(job.result, job.style, job.language);
  const style = input.style ?? paint?.style ?? null;
  if (!style) throw new Error("Widget style is missing");

  const html = assembleWidgetHtml({
    source: job.result,
    language: input.metadata.language,
    style,
  });
  const zip = packWidgetZip({
    html,
    script: job.result.script.trim(),
    poster: widgetPoster(style),
  });

  let materialId = input.draftId;
  if (materialId) {
    const bundle = await getMaterialBundle(materialId);
    if (!bundle || bundle.status !== "draft") {
      materialId = null;
    }
  }
  if (materialId) {
    await updateMaterialMetadata(materialId, input.metadata);
    await addMaterialVersion(materialId, zip);
  } else {
    materialId = await createMaterial(input.metadata, zip);
  }
  if (input.status !== "draft") {
    const published = await setMaterialStatus(materialId, input.status);
    if (published.error) throw new Error(published.error);
  }
  if (job.previewPrefix) await deletePrefix(job.previewPrefix);
  return materialId;
};

const readObject = async (key: string): Promise<Buffer | null> => {
  const local = await readLocalObject(key);
  if (local) return local;
  const url = objectPublicUrl(key);
  if (url.startsWith("/")) return null;
  const response = await fetch(url);
  if (!response.ok) return null;
  return Buffer.from(await response.arrayBuffer());
};

/** index.html plus its one relative script, for an edit of an uploaded bundle. */
export const readBundleSource = async (
  storagePrefix: string,
): Promise<{ markup: string; script: string } | { error: string }> => {
  const htmlKey = materialEntryKey(storagePrefix);
  const htmlBytes = await readObject(htmlKey);
  if (!htmlBytes) return { error: "Could not read the bundle." };
  const html = htmlBytes.toString("utf8");
  const match = html.match(/<script[^>]*\ssrc=["'](\.\/[^"'?#]+)["']/i);
  const scriptName = match?.[1]?.replace(/^\.\//, "") ?? "";
  if (!scriptName || scriptName.includes("/") || scriptName.includes("..")) {
    return {
      error: "Edit with AI needs one relative script. This bundle stays upload-only.",
    };
  }
  const scriptBytes = await readObject(
    `${storagePrefix.replace(/\/$/, "")}/${scriptName}`,
  );
  if (!scriptBytes) return { error: "Could not read the script." };
  return extractWidgetSource(html, scriptBytes.toString("utf8"));
};
