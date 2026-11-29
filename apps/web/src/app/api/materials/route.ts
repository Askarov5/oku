import { NextResponse } from "next/server";
import { searchPublishedMaterials } from "@/lib/materials/store";
import { requireUser } from "@/lib/user-session";

export const GET = async (request: Request): Promise<NextResponse> => {
  const auth = await requireUser(request, "teacher");
  if ("error" in auth) return auth.error;

  const url = new URL(request.url);
  const gradeRaw = url.searchParams.get("grade");
  const grade = gradeRaw ? Number(gradeRaw) : null;
  const materials = await searchPublishedMaterials({
    q: url.searchParams.get("q") ?? undefined,
    kind: url.searchParams.get("kind") ?? undefined,
    language: url.searchParams.get("language") ?? undefined,
    topic: url.searchParams.get("topic") ?? undefined,
    grade: grade !== null && Number.isFinite(grade) ? grade : null,
  });
  return NextResponse.json({ materials });
};
