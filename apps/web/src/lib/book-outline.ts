import {
  PageExtractedJsonSchema,
  buildUnits,
  bodyUnits,
  collectTocEntries,
  matterUnits,
  readStoredContents,
  type ContentsEntry,
  type PageRole,
  type UnitDraft,
  type UnitHeader,
} from "@oku/shared-types";
import { useMemo } from "react";
import { pageRangeLabel } from "./page-label";
import type { PageRef } from "./page-label";

interface StoredPage {
  pageNumber: number;
  extractedJson?: unknown;
  pageRole?: PageRole | string;
}

/** Navigation outline sent to the client. Unit bodies stay on the unit route. */
export interface BookOutlineSnapshot {
  contents: ContentsEntry[] | null;
  printed: Array<[number, string | null]>;
  unitOfPage: Array<[number, number]>;
  pageRoles: Array<[number, PageRole]>;
  units: Array<{
    orderIndex: number;
    header: UnitHeader;
  }>;
}

export interface BookOutline {
  /** The units the book's pages form right now, whether or not they are published yet. */
  units: UnitDraft[];
  /** Lesson units only (excludes front/back matter). */
  body: UnitDraft[];
  /** Cover, glossary, appendix, answers reference units. */
  matter: UnitDraft[];
  /** Saved or derived table of contents for the sidebar. */
  contents: ContentsEntry[] | null;
  /** Printed page number by PDF position; null where none is recorded. */
  printed: Map<number, string | null>;
  /** Index of the unit that holds each page's anchor. Pages without content are absent. */
  unitOfPage: Map<number, number>;
  /** Role by PDF page number. */
  pageRoles: Map<number, PageRole>;
}

/** The extracted content of a stored page, or null while it has none in the current shape. */
export const readPageJson = (page: StoredPage) => {
  if (!page.extractedJson) {
    return null;
  }
  const parsed = PageExtractedJsonSchema.safeParse(page.extractedJson);
  return parsed.success ? parsed.data : null;
};

export const buildOutline = (
  pages: StoredPage[],
  bookTitle: string,
  options: {
    language?: "ky" | "ru";
    contentsOutline?: unknown;
  } = {},
): BookOutline => {
  const pageRoles = new Map<number, PageRole>();
  pages.forEach((page) => {
    const role = (page.pageRole as PageRole | undefined) ?? "body";
    pageRoles.set(page.pageNumber, role);
  });

  const extracted = pages
    .map(readPageJson)
    .filter((json): json is NonNullable<typeof json> => json !== null);

  const contents: ContentsEntry[] | null =
    readStoredContents(options.contentsOutline) ??
    (() => {
      const fromToc = collectTocEntries(
        extracted
          .filter((page) => pageRoles.get(page.pageNumber) === "table_of_contents")
          .map((page) => ({ pageNumber: page.pageNumber, extractedJson: page })),
      );
      return fromToc.length > 0 ? fromToc : null;
    })();

  const units = buildUnits(extracted, bookTitle, {
    language: options.language ?? "ky",
    pageRoles,
    contentsOutline: contents,
  });

  const printed = new Map<number, string | null>(
    pages.map((page) => [page.pageNumber, null]),
  );
  extracted.forEach((json) => printed.set(json.pageNumber, json.printedPage));

  const unitOfPage = new Map<number, number>();
  units.forEach((unit) => {
    unit.body.forEach((block) => {
      if (block.type === "page_anchor") {
        unitOfPage.set(block.pageNumber, unit.orderIndex);
      }
    });
  });

  return {
    units,
    body: bodyUnits(units),
    matter: matterUnits(units),
    contents,
    printed,
    unitOfPage,
    pageRoles,
  };
};

/**
 * "Open page 42": the printed number wins, as in the paper book; a number that
 * is printed nowhere falls back to the position in the PDF.
 */
export const findPage = (outline: BookOutline, query: string): number | null => {
  const wanted = query.trim().toLowerCase();
  if (!wanted) {
    return null;
  }
  for (const [pageNumber, printedPage] of outline.printed) {
    if (printedPage?.toLowerCase() === wanted) {
      return pageNumber;
    }
  }
  const position = Number(wanted);
  return Number.isInteger(position) && outline.printed.has(position)
    ? position
    : null;
};

export const pageRef = (outline: BookOutline, pageNumber: number): PageRef => ({
  pageNumber,
  printedPage: outline.printed.get(pageNumber) ?? null,
});

export const unitRangeLabel = (
  outline: BookOutline,
  header: { pageStart: number; pageEnd: number },
): string =>
  pageRangeLabel(
    pageRef(outline, header.pageStart),
    pageRef(outline, header.pageEnd),
  );

export const unitHref = (bookId: string, unitIndex: number): string =>
  `/admin/library/${bookId}/units/${unitIndex + 1}`;

export const pageAnchorId = (pageNumber: number): string => `page-${pageNumber}`;

/** Where "open page N" lands: inside its unit when it has one, else on the page's review screen. */
export const readingHref = (
  bookId: string,
  outline: BookOutline,
  pageNumber: number,
): string => {
  const unitIndex = outline.unitOfPage.get(pageNumber);
  return unitIndex === undefined
    ? `/admin/library/${bookId}/pages/${pageNumber}`
    : `${unitHref(bookId, unitIndex)}#${pageAnchorId(pageNumber)}`;
};

/** Drop unit bodies. The client rebuilds maps from this instead of every page's JSON. */
export const snapshotOutline = (outline: BookOutline): BookOutlineSnapshot => ({
  contents: outline.contents,
  printed: [...outline.printed],
  unitOfPage: [...outline.unitOfPage],
  pageRoles: [...outline.pageRoles],
  units: outline.units.map((unit) => ({
    orderIndex: unit.orderIndex,
    header: unit.header,
  })),
});

export const hydrateOutline = (snapshot: BookOutlineSnapshot): BookOutline => {
  const units = snapshot.units.map((unit) => ({
    orderIndex: unit.orderIndex,
    header: unit.header,
    body: [],
  }));
  return {
    units,
    body: bodyUnits(units),
    matter: matterUnits(units),
    contents: snapshot.contents,
    printed: new Map(snapshot.printed),
    unitOfPage: new Map(snapshot.unitOfPage),
    pageRoles: new Map(snapshot.pageRoles),
  };
};

export const useBookOutline = (
  data: { outline: BookOutlineSnapshot } | null,
): BookOutline | null =>
  useMemo(() => (data ? hydrateOutline(data.outline) : null), [data]);
