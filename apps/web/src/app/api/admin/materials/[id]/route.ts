import { teachingMaterials } from "@oku/db";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { listCategories } from "@/lib/catalog-db";
import { getDb } from "@/lib/db";
import { isMetadataError, parseMaterialMetadata } from "@/lib/materials/metadata";
import {
  addMaterialVersion,
  deleteMaterial,
  listAdminMaterials,
  setMaterialStatus,
  updateMaterialMetadata,
} from "@/lib/materials/store";
import type { TeachingMaterialStatus } from "@/lib/materials";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const isStatus = (value: string): value is TeachingMaterialStatus =>
  value === "draft" || value === "published" || value === "archived";

export const PATCH = async (
  request: Request,
  context: RouteContext,
): Promise<NextResponse> => {
  const authPromise = requireAdmin(request);
  const paramsPromise = context.params;
  const formPromise = request.formData();
  const categoriesPromise = listCategories();
  const denied = await authPromise;
  if (denied) return denied;

  const [{ id }, form, categories] = await Promise.all([
    paramsPromise,
    formPromise,
    categoriesPromise,
  ]);
  const db = getDb();
  const [existing] = await db
    .select({ id: teachingMaterials.id })
    .from(teachingMaterials)
    .where(eq(teachingMaterials.id, id))
    .limit(1);
  if (!existing) {
    return NextResponse.json({ error: "Material not found" }, { status: 404 });
  }

  const metadata = parseMaterialMetadata(
    {
      name: form.get("name"),
      description: form.get("description"),
      kind: form.get("kind"),
      language: form.get("language"),
      grade: form.get("grade"),
      topics: form.get("topics"),
      categoryId: form.get("categoryId"),
      subcategoryId: form.get("subcategoryId"),
    },
    categories,
  );
  if (isMetadataError(metadata)) {
    return NextResponse.json({ error: metadata.error }, { status: 400 });
  }

  await updateMaterialMetadata(id, metadata);

  const file = form.get("file");
  if (file instanceof File && file.size > 0) {
    try {
      await addMaterialVersion(id, Buffer.from(await file.arrayBuffer()));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not save the bundle";
      return NextResponse.json({ error: message }, { status: 400 });
    }
  }

  const statusRaw = String(form.get("status") ?? "");
  if (isStatus(statusRaw)) {
    const result = await setMaterialStatus(id, statusRaw);
    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
  }

  const materials = await listAdminMaterials();
  return NextResponse.json({ materials });
};

export const DELETE = async (
  request: Request,
  context: RouteContext,
): Promise<NextResponse> => {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  const { id } = await context.params;
  const removed = await deleteMaterial(id);
  if (!removed) {
    return NextResponse.json({ error: "Material not found" }, { status: 404 });
  }
  const materials = await listAdminMaterials();
  return NextResponse.json({ materials });
};
