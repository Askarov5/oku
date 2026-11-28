import type { BookPage } from "@oku/db";
import { bookPages, ingestionJobs } from "@oku/db";
import type { UnitDraft } from "@oku/shared-types";
import { asc, desc, eq } from "drizzle-orm";
import { buildOutline, snapshotOutline } from "./book-outline";
import type { BookOutline } from "./book-outline";
import type { BookDetail, BookPageSummary } from "./book-detail";
import type { LibraryBook } from "./catalog";
import { findLibraryBook } from "./catalog-db";
import { getDb } from "./db";

interface BookReading {
  book: LibraryBook;
  pages: BookPage[];
  outline: BookOutline;
}

const stamp = (value: Date | string | null | undefined): string => {
  if (value instanceof Date) {
    return value.toISOString();
  }
  return value ?? "";
};

/** Body extraction stays on the server. Special pages stay, for the review modal. */
const summarizePage = (page: BookPage): BookPageSummary => {
  const summary: BookPageSummary = {
    id: page.id,
    bookId: page.bookId,
    pageNumber: page.pageNumber,
    pageRole: page.pageRole,
    rawImageUrl: page.rawImageUrl,
    status: page.status,
    errorMessage: page.errorMessage,
    stage: page.stage,
    updatedAt: stamp(page.updatedAt),
  };
  if (page.pageRole !== "body" && page.extractedJson != null) {
    summary.extractedJson = page.extractedJson;
  }
  return summary;
};

/** Pages for one book, with the outline still holding unit bodies. */
const loadBookReading = async (bookId: string): Promise<BookReading | null> => {
  const book = await findLibraryBook(bookId);
  if (!book) {
    return null;
  }

  const db = getDb();
  const pages = await db
    .select()
    .from(bookPages)
    .where(eq(bookPages.bookId, bookId))
    .orderBy(asc(bookPages.pageNumber));

  const language = book.language === "ru" ? "ru" : "ky";
  return {
    book,
    pages,
    outline: buildOutline(pages, book.title, {
      language,
      contentsOutline: book.contentsOutline,
    }),
  };
};

/**
 * The shape the rail, book screen, and page review share. Unit bodies are
 * omitted so a poll does not ship every page's extraction.
 */
export const loadBookDetail = async (
  bookId: string,
): Promise<BookDetail | null> => {
  const db = getDb();
  const [reading, jobs] = await Promise.all([
    loadBookReading(bookId),
    db
      .select()
      .from(ingestionJobs)
      .where(eq(ingestionJobs.bookId, bookId))
      .orderBy(desc(ingestionJobs.createdAt)),
  ]);
  if (!reading) {
    return null;
  }
  return {
    book: reading.book,
    pages: reading.pages.map(summarizePage),
    jobs,
    outline: snapshotOutline(reading.outline),
  };
};

export type BookUnitResult =
  | { status: "missing-book" }
  | { status: "missing-unit" }
  | { status: "ready"; unit: UnitDraft };

/** One unit, including its body, for the reading screen. */
export const loadBookUnit = async (
  bookId: string,
  unitNumber: number,
): Promise<BookUnitResult> => {
  const reading = await loadBookReading(bookId);
  if (!reading) {
    return { status: "missing-book" };
  }
  const unit = reading.outline.units[unitNumber - 1];
  if (!unit) {
    return { status: "missing-unit" };
  }
  return { status: "ready", unit };
};
