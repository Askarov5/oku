import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import type { TeachingMaterialStatus } from "@/lib/materials";
import { isMetadataError, parseMaterialMetadata } from "@/lib/materials/metadata";
import { createMaterial, listAdminMaterials, setMaterialStatus } from "@/lib/materials/store";

const isStatus = (value: string): value is TeachingMaterialStatus =>
  value === "draft" || value === "published" || value === "archived";

export const GET = async (request: Request): Promise<NextResponse> => {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  const materials = await listAdminMaterials();
  return NextResponse.json({ materials });
};

export const POST = async (request: Request): Promise<NextResponse> => {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  const form = await request.formData();
  const metadata = parseMaterialMetadata({
    name: form.get("name"),
    description: form.get("description"),
    kind: form.get("kind"),
    language: form.get("language"),
    grade: form.get("grade"),
    topics: form.get("topics"),
  });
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
