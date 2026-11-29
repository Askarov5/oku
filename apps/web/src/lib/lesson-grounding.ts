import { bookPages } from "@oku/db";
import type { UnitDraft } from "@oku/shared-types";
import { asc, eq, inArray } from "drizzle-orm";
import { buildOutline, unitRangeLabel } from "./book-outline";
import type { BookOutline } from "./book-outline";
import { findLibraryBook, listLibraryBooks } from "./catalog-db";
import type { LibraryBook } from "./catalog";
import { getDb } from "./db";
import type { StudioBookOption, StudioFigure, StudioUnitOption } from "./lesson-studio";
import { SAMPLE_STUDIO_BOOKS } from "./lesson-studio";

const MARKDOWN_CAP = 12_000;
/** Enough prose to build the 220-character catalog blurb. */
const SUMMARY_SCAN = 800;

const summarizeMarkdown = (raw: string): string => {
  const plain = raw
    .replace(/[#>*`|_~-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return plain.length > 220 ? `${plain.slice(0, 217)}…` : plain;
};

interface UnitText {
  summary: string;
  figures: StudioFigure[];
  markdownExcerpt?: string;
}

/** Walk a unit once. The catalog keeps a short blurb; create also keeps an excerpt. */
const readUnitText = (
  unit: UnitDraft,
  outline: BookOutline,
  withExcerpt: boolean,
): UnitText => {
  const markdownChunks: string[] = [];
  const figures: StudioFigure[] = [];
  let scanned = 0;

  for (const block of unit.body) {
    if (block.type === "markdown") {
      if (withExcerpt || scanned < SUMMARY_SCAN) {
        markdownChunks.push(block.markdown);
        scanned += block.markdown.length;
      }
    } else if (withExcerpt && block.type === "image") {
      figures.push({
        id: block.id,
        url: block.url,
        caption: block.caption ?? (block.alt || "Textbook figure"),
        description: block.ai_description,
        pageLabel: unitRangeLabel(outline, unit.header),
      });
    }
  }

  const fullText = markdownChunks.join("\n\n");
  const pageRange = unitRangeLabel(outline, unit.header);
  return {
    summary:
      summarizeMarkdown(fullText.slice(0, SUMMARY_SCAN)) ||
      `${unit.header.title} (${pageRange})`,
    figures,
    ...(withExcerpt
      ? { markdownExcerpt: fullText.slice(0, MARKDOWN_CAP) }
      : {}),
  };
};

const toStudioUnit = (
  bookId: string,
  unit: UnitDraft,
  index: number,
  outline: BookOutline,
  withExcerpt: boolean,
): StudioUnitOption & { markdownExcerpt?: string } => {
  const text = readUnitText(unit, outline, withExcerpt);
  return {
    id: `${bookId}-u-${index + 1}`,
    orderIndex: unit.orderIndex,
    title: unit.header.title,
    pageRangeLabel: unitRangeLabel(outline, unit.header),
    summary: text.summary,
    keyTerms: [unit.header.title],
    figures: text.figures,
    ...(text.markdownExcerpt !== undefined
      ? { markdownExcerpt: text.markdownExcerpt }
      : {}),
  };
};

const toStudioBook = (
  book: LibraryBook,
  units: StudioUnitOption[],
): StudioBookOption => ({
  id: book.id,
  title: book.title,
  language: book.language,
  categoryName: book.categoryName,
  subcategoryName: book.subcategoryName,
  isSchoolTextbook: book.isSchoolTextbook,
  grade: book.grade,
  publishedYear: book.publishedYear,
  source: "library",
  units,
});

/**
 * Books and unit titles for the setup screen. One page query for the shelf.
 * Excerpts and figures are left out; create loads them for the chosen unit.
 */
export const loadStudioCatalog = async (): Promise<StudioBookOption[]> => {
  const db = getDb();
  const libraryBooks = await listLibraryBooks();
  const bookIds = libraryBooks.map((book) => book.id);
  const pages =
    bookIds.length === 0
      ? []
      : await db
          .select({
            bookId: bookPages.bookId,
            pageNumber: bookPages.pageNumber,
            extractedJson: bookPages.extractedJson,
            pageRole: bookPages.pageRole,
          })
          .from(bookPages)
          .where(inArray(bookPages.bookId, bookIds))
          .orderBy(asc(bookPages.bookId), asc(bookPages.pageNumber));

  const pagesByBook = new Map<string, typeof pages>();
  for (const page of pages) {
    const group = pagesByBook.get(page.bookId);
    if (group) {
      group.push(page);
    } else {
      pagesByBook.set(page.bookId, [page]);
    }
  }

  const result: StudioBookOption[] = [];
  for (const book of libraryBooks) {
    const language = book.language === "ru" ? "ru" : "ky";
    const outline = buildOutline(pagesByBook.get(book.id) ?? [], book.title, {
      language,
      contentsOutline: book.contentsOutline,
    });
    if (outline.body.length === 0) continue;
    result.push(
      toStudioBook(
        book,
        outline.body.map((unit, index) =>
          toStudioUnit(book.id, unit, index, outline, false),
        ),
      ),
    );
  }

  return [...result, ...SAMPLE_STUDIO_BOOKS];
};

export const resolveUnitForLesson = async (input: {
  bookId: string;
  unitId?: string;
  unitIndex: number;
}): Promise<{
  book: StudioBookOption;
  unit: StudioUnitOption & { markdownExcerpt?: string };
} | null> => {
  const sample = SAMPLE_STUDIO_BOOKS.find((item) => item.id === input.bookId);
  if (sample) {
    const unit =
      (input.unitId
        ? sample.units.find((item) => item.id === input.unitId)
        : undefined) ?? sample.units[input.unitIndex];
    if (!unit) return null;
    return { book: sample, unit };
  }

  const book = await findLibraryBook(input.bookId);
  if (!book) return null;

  const db = getDb();
  const pages = await db
    .select({
      pageNumber: bookPages.pageNumber,
      extractedJson: bookPages.extractedJson,
      pageRole: bookPages.pageRole,
    })
    .from(bookPages)
    .where(eq(bookPages.bookId, book.id))
    .orderBy(asc(bookPages.pageNumber));

  const language = book.language === "ru" ? "ru" : "ky";
  const outline = buildOutline(pages, book.title, {
    language,
    contentsOutline: book.contentsOutline,
  });
  if (outline.body.length === 0) return null;

  const byId = input.unitId
    ? outline.body.findIndex(
        (_unit, index) => `${book.id}-u-${index + 1}` === input.unitId,
      )
    : -1;
  const index = byId >= 0 ? byId : input.unitIndex;
  const draft = outline.body[index];
  if (!draft) return null;

  const unit = toStudioUnit(book.id, draft, index, outline, true);
  return { book: toStudioBook(book, [unit]), unit };
};
