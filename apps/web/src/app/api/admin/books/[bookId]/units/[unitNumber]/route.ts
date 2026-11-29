import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { loadBookUnit } from "@/lib/book-detail-response";

interface RouteContext {
  params: Promise<{ bookId: string; unitNumber: string }>;
}

/** One unit's header and body. The book detail response does not carry bodies. */
export const GET = async (
  request: Request,
  context: RouteContext,
): Promise<NextResponse> => {
  const denied = await requireAdmin(request);
  if (denied) {
    return denied;
  }

  const { bookId, unitNumber: unitNumberRaw } = await context.params;
  const unitNumber = Number(unitNumberRaw);
  if (!Number.isInteger(unitNumber) || unitNumber < 1) {
    return NextResponse.json({ error: "invalid unit" }, { status: 400 });
  }

  const result = await loadBookUnit(bookId, unitNumber);
  if (result.status === "missing-book") {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  if (result.status === "missing-unit") {
    return NextResponse.json({ error: "unit not found" }, { status: 404 });
  }

  return NextResponse.json({ unit: result.unit });
};
