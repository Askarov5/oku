import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { listCategories } from "@/lib/catalog-db";
import type { TeachingMaterialStatus } from "@/lib/materials";
import { isMetadataError, parseMaterialMetadata } from "@/lib/materials/metadata";
import { createMaterial, listAdminMaterials, setMaterialStatus } from "@/lib/materials/store";

const isStatus = (value: string): value is TeachingMaterialStatus =>
  value === "draft" || value === "published" || value === "archived";

const readMetadata = (form: FormData, categories: Awaited<ReturnType<typeof listCategories>>) =>
  parseMaterialMetadata(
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

export const GET = async (request: Request): Promise<NextResponse> => {
  const authPromise = requireAdmin(request);
  const materialsPromise = listAdminMaterials();
  const categoriesPromise = listCategories();
  const denied = await authPromise;
  if (denied) return denied;
  const [materials, categories] = await Promise.all([materialsPromise, categoriesPromise]);
  return NextResponse.json({ materials, categories });
};

export const POST = async (request: Request): Promise<NextResponse> => {
  const authPromise = requireAdmin(request);
  const formPromise = request.formData();
  const categoriesPromise = listCategories();
  const denied = await authPromise;
  if (denied) return denied;
  const [form, categories] = await Promise.all([formPromise, categoriesPromise]);
  const metadata = readMetadata(form, categories);
  if (isMetadataError(metadata)) {
    return NextResponse.json({ error: metadata.error }, { status: 400 });
  }

  const file = form.get("file");
  let zip: Buffer | null = null;
  if (file instanceof File && file.size > 0) {
    zip = Buffer.from(await file.arrayBuffer());
  }

  try {
    const id = await createMaterial(metadata, zip);
    const statusRaw = String(form.get("status") ?? "");
    if (isStatus(statusRaw) && statusRaw !== "draft") {
      const result = await setMaterialStatus(id, statusRaw);
      if (result.error) {
        return NextResponse.json({ error: result.error }, { status: 400 });
      }
    }
    const materials = await listAdminMaterials();
    return NextResponse.json({ id, materials }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save the bundle";
    return NextResponse.json({ error: message }, { status: 400 });
  }
};
