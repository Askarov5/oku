import { NextResponse } from "next/server";
import { mediaHeadersForKey } from "@/lib/materials/media";
import { readLocalObject } from "@/lib/storage";

interface RouteContext {
  params: Promise<{ key: string[] }>;
}

export const GET = async (
  request: Request,
  context: RouteContext,
): Promise<NextResponse> => {
  const { key: parts } = await context.params;
  const key = parts.join("/");
  const body = await readLocalObject(key);
  if (!body) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  const origin = new URL(request.url).origin;
  return new NextResponse(new Uint8Array(body), {
    headers: mediaHeadersForKey(key, origin),
  });
};
