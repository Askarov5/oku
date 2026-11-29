import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";

/** Access check with no catalog. Book, unit, and page screens use this. */
export const GET = async (request: Request): Promise<NextResponse> => {
  const denied = await requireAdmin(request);
  if (denied) {
    return denied;
  }
  return NextResponse.json({ ok: true });
};
