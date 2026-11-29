"use client";

import { pageRoleLabel } from "@oku/shared-types";
import type { ReactElement } from "react";
import Link from "next/link";
import { unitHref, unitRangeLabel } from "@/lib/book-outline";
import type { BookOutline } from "@/lib/book-outline";
import { HEADING_INDENT } from "@/lib/heading-indent";

interface BookUnitIndexProps {
  bookId: string;
  language: string;
  published: boolean;
  outline: BookOutline;
}

/** One row per unit header, in book order. */
export const BookUnitIndex = ({
  bookId,
  language,
  published,
  outline,
}: BookUnitIndexProps): ReactElement | null => {
  if (outline.units.length === 0) {
    return null;
  }
  return (
    <section className="mt-11" aria-labelledby="units-heading">
      <div className="flex items-baseline justify-between gap-4">
        <h3 id="units-heading" className="text-lg font-semibold">
          Units
        </h3>
        <p className="font-mono text-xs tabular-nums text-[var(--text-secondary)]">
          {outline.units.length} {outline.units.length === 1 ? "unit" : "units"} ·{" "}
          {published ? "published" : "not published"}
        </p>
      </div>
      <ol
        lang={language}
        className="mt-4 divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]"
      >
        {outline.units.map((unit) => (
          <li
            key={unit.orderIndex}
            className="relative flex items-baseline gap-3 px-1 py-3 text-sm transition-colors hover:bg-[var(--bg-hover)] active:bg-[var(--bg-hover)]"
          >
            <span className="w-6 shrink-0 font-mono text-xs tabular-nums text-[var(--text-secondary)]">
              {unit.orderIndex + 1}
            </span>
            <Link
              href={unitHref(bookId, unit.orderIndex)}
              className="min-w-0 font-medium after:absolute after:inset-0"
              style={{
                marginLeft: `calc(${unit.header.level - 1} * ${HEADING_INDENT})`,
              }}
            >
              {unit.header.title}
              {unit.header.kind && unit.header.kind !== "body" ? (
                <span className="ml-2 font-normal text-[var(--text-secondary)]">
                  ({pageRoleLabel(unit.header.kind)})
                </span>
              ) : null}
            </Link>
            <span className="ml-auto shrink-0 font-mono text-xs tabular-nums text-[var(--text-secondary)]">
              {unitRangeLabel(outline, unit.header)}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
};
