import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { listCategories } from "@/lib/catalog-db";
import { isMetadataError, parseMaterialMetadata } from "@/lib/materials/metadata";
import {
  discardMaterialPreview,
  readMaterialJob,
  saveMaterialJob,
} from "@/lib/materials/jobs";
import { getMaterialBundle, listAdminMaterials } from "@/lib/materials/store";
import { isWidgetStyle } from "@/lib/materials/widget-options";
import type { TeachingMaterialStatus } from "@/lib/materials";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const isStatus = (value: string): value is TeachingMaterialStatus =>
  value === "draft" || value === "published" || value === "archived";

export const GET = async (
  request: Request,
  context: RouteContext,
): Promise<NextResponse> => {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  const { id } = await context.params;
  const job = await readMaterialJob(id);
  if (!job) return NextResponse.json({ error: "Job not found" }, { status: 404 });
  return NextResponse.json(job);
};

export const DELETE = async (
  request: Request,
  context: RouteContext,
): Promise<NextResponse> => {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  const { id } = await context.params;
  await discardMaterialPreview(id);
  return NextResponse.json({ ok: true });
};

export const POST = async (
  request: Request,
  context: RouteContext,
): Promise<NextResponse> => {
  const authPromise = requireAdmin(request);
  const paramsPromise = context.params;
  const bodyPromise = request.json() as Promise<Record<string, unknown>>;
  const categoriesPromise = listCategories();
  const denied = await authPromise;
  if (denied) return denied;
  const [{ id }, body, categories] = await Promise.all([
    paramsPromise,
    bodyPromise,
    categoriesPromise,
  ]);
  const metadata = parseMaterialMetadata(body, categories);
  if (isMetadataError(metadata)) {
    return NextResponse.json({ error: metadata.error }, { status: 400 });
  }
  const statusRaw = typeof body.status === "string" ? body.status : "draft";
  if (!isStatus(statusRaw)) {
    return NextResponse.json({ error: "Status is not valid" }, { status: 400 });
  }
  const styleRaw = typeof body.style === "string" ? body.style : "";
  const style = isWidgetStyle(styleRaw) ? styleRaw : null;
  const requestedId = typeof body.materialId === "string" ? body.materialId : "";
  let draftId: string | null = null;
  if (requestedId) {
    const bundle = await getMaterialBundle(requestedId);
    if (bundle?.status === "draft") draftId = requestedId;
  }
  try {
    const materialId = await saveMaterialJob({
      jobId: id,
      metadata,
      status: statusRaw,
      style,
      draftId,
    });
    const materials = await listAdminMaterials();
    return NextResponse.json({ id: materialId, materials });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save the widget";
    return NextResponse.json({ error: message }, { status: 400 });
  }
};
