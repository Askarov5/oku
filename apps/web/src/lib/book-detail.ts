import type { BookPage, IngestionJob } from "@oku/db";
import type { LibraryBook } from "./catalog";
import type { BookOutlineSnapshot } from "./book-outline";

/**
 * One page as the library screens navigate it. Body pages omit extractedJson;
 * that text is loaded for the single page or unit on screen. Special pages keep
 * theirs so the review modal can edit them without a second request.
 */
export interface BookPageSummary {
  id: string;
  bookId: string;
  pageNumber: number;
  pageRole: BookPage["pageRole"];
  rawImageUrl: string | null;
  status: BookPage["status"];
  errorMessage: string | null;
  stage: string | null;
  updatedAt: string;
  extractedJson?: unknown;
}

/** Book, jobs, page summaries, and a navigation outline. No published unit bodies. */
export interface BookDetail {
  book: LibraryBook;
  pages: BookPageSummary[];
  jobs: IngestionJob[];
  outline: BookOutlineSnapshot;
}
