import type { BookPage, IngestionJob } from "@oku/db";
import { bookPages, ingestionJobs } from "@oku/db";
import type { UnitDraft } from "@oku/shared-types";
import { asc, desc, eq } from "drizzle-orm";
import type { BookStatusPoll } from "./book-detail-poll";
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

export interface LoadBookDetailOptions {
  /** False skips page text and the outline. The client already has both. */
  includeText?: boolean;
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

const loadJobs = async (bookId: string): Promise<IngestionJob[]> => {
  const db = getDb();
  return db
    .select()
    .from(ingestionJobs)
    .where(eq(ingestionJobs.bookId, bookId))
    .orderBy(desc(ingestionJobs.createdAt));
};

/**
 * One in-flight full read per book. The book screen and the unit screen ask
 * for the same pages at once; a second call shares this promise, then it drops.
 */
const readings = new Map<string, Promise<BookReading | null>>();

const readBook = async (bookId: string): Promise<BookReading | null> => {
  const db = getDb();
  const [book, pages] = await Promise.all([
    findLibraryBook(bookId),
    db
      .select()
      .from(bookPages)
      .where(eq(bookPages.bookId, bookId))
      .orderBy(asc(bookPages.pageNumber)),
  ]);
  if (!book) {
    return null;
  }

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

/** Pages for one book, with the outline still holding unit bodies. */
const loadBookReading = (bookId: string): Promise<BookReading | null> => {
  const existing = readings.get(bookId);
  if (existing) {
    return existing;
  }
  const pending = readBook(bookId).finally(() => {
    if (readings.get(bookId) === pending) {
      readings.delete(bookId);
    }
  });
  readings.set(bookId, pending);
  return pending;
};

const loadBookStatus = async (bookId: string): Promise<BookStatusPoll | null> => {
  const db = getDb();
  const [book, pages, jobs] = await Promise.all([
    findLibraryBook(bookId),
    db
      .select({
        id: bookPages.id,
        bookId: bookPages.bookId,
        pageNumber: bookPages.pageNumber,
        pageRole: bookPages.pageRole,
        status: bookPages.status,
        errorMessage: bookPages.errorMessage,
        stage: bookPages.stage,
        updatedAt: bookPages.updatedAt,
      })
      .from(bookPages)
      .where(eq(bookPages.bookId, bookId))
      .orderBy(asc(bookPages.pageNumber)),
    loadJobs(bookId),
  ]);
  if (!book) {
    return null;
  }
  return {
    book,
    pages: pages.map((page) => ({
      id: page.id,
      bookId: page.bookId,
      pageNumber: page.pageNumber,
      pageRole: page.pageRole,
      status: page.status,
      errorMessage: page.errorMessage,
      stage: page.stage,
      updatedAt: stamp(page.updatedAt),
    })),
    jobs,
  };
};

/**
 * The shape the rail, book screen, and page review share. Unit bodies are
 * omitted so a poll does not ship every page's extraction.
 */
export const loadBookDetail = async (
  bookId: string,
  { includeText = true }: LoadBookDetailOptions = {},
): Promise<BookDetail | BookStatusPoll | null> => {
  if (!includeText) {
    return loadBookStatus(bookId);
  }
  const [reading, jobs] = await Promise.all([
    loadBookReading(bookId),
    loadJobs(bookId),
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
