import type { IngestionJob } from "@oku/db";
import type { BookDetail, BookPageSummary } from "./book-detail";
import type { LibraryBook } from "./catalog";

/** A poll of page status and jobs. No page text and no outline. */
export interface BookStatusPoll {
  book: LibraryBook;
  pages: Array<
    Pick<
      BookPageSummary,
      | "id"
      | "bookId"
      | "pageNumber"
      | "pageRole"
      | "status"
      | "errorMessage"
      | "stage"
      | "updatedAt"
    >
  >;
  jobs: IngestionJob[];
}

export interface StatusPollDecision {
  /** The detail to keep. The same object when nothing visible changed. */
  detail: BookDetail;
  /**
   * True when units, special-page text, or the book row may have changed,
   * so the caller must follow with a full read.
   */
  reload: boolean;
}

const stamp = (value: Date | string | null | undefined): string => {
  if (value instanceof Date) {
    return value.toISOString();
  }
  return value ?? "";
};

const sameJobs = (current: IngestionJob[], next: IngestionJob[]): boolean => {
  if (current.length !== next.length) {
    return false;
  }
  for (let index = 0; index < current.length; index += 1) {
    const left = current[index];
    const right = next[index];
    if (
      !left ||
      !right ||
      left.id !== right.id ||
      left.status !== right.status ||
      left.completedPages !== right.completedPages ||
      left.failedPages !== right.failedPages ||
      stamp(left.updatedAt) !== stamp(right.updatedAt)
    ) {
      return false;
    }
  }
  return true;
};

const bookRowChanged = (current: LibraryBook, next: LibraryBook): boolean =>
  stamp(current.updatedAt) !== stamp(next.updatedAt) ||
  current.status !== next.status ||
  current.bodyConversionQueued !== next.bodyConversionQueued ||
  current.title !== next.title;

/**
 * Patches stage, status, role, and jobs onto the detail already on screen.
 * A stage or job tick stays a patch. A status, role, page-set, or book-row
 * change asks for a full fetch so the outline and special-page text stay true.
 */
export const applyStatusPoll = (
  current: BookDetail,
  poll: BookStatusPoll,
): StatusPollDecision => {
  const pageSetChanged =
    current.pages.length !== poll.pages.length ||
    current.pages.some(
      (page, index) => page.pageNumber !== poll.pages[index]?.pageNumber,
    );
  const statusOrRoleChanged = current.pages.some((page, index) => {
    const next = poll.pages[index];
    return (
      !next ||
      page.status !== next.status ||
      page.pageRole !== next.pageRole
    );
  });
  const reload =
    pageSetChanged || statusOrRoleChanged || bookRowChanged(current.book, poll.book);

  const pages = current.pages.map((page, index) => {
    const next = poll.pages[index];
    if (
      !next ||
      next.pageNumber !== page.pageNumber ||
      (page.status === next.status &&
        page.stage === next.stage &&
        page.pageRole === next.pageRole &&
        page.errorMessage === next.errorMessage &&
        page.updatedAt === next.updatedAt)
    ) {
      return page;
    }
    return {
      ...page,
      status: next.status,
      stage: next.stage,
      pageRole: next.pageRole,
      errorMessage: next.errorMessage,
      updatedAt: next.updatedAt,
    };
  });
  const jobs = sameJobs(current.jobs, poll.jobs) ? current.jobs : poll.jobs;
  const book = bookRowChanged(current.book, poll.book) ? poll.book : current.book;
  const pagesSame = pages.every((page, index) => page === current.pages[index]);
  if (pagesSame && jobs === current.jobs && book === current.book) {
    return { detail: current, reload };
  }
  return {
    detail: { ...current, book, pages, jobs, outline: current.outline },
    reload,
  };
};
