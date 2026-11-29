"use client";

import { Button, RefreshIcon, StatusPill } from "@oku/ui";
import type { ReactElement } from "react";
import { BookCover } from "@/components/book-cover";
import { LibraryBackLink } from "@/components/library-back-link";
import { bookStatusLabel, shelfLine } from "@/lib/catalog";
import type { LibraryBook } from "@/lib/catalog";

interface BookDetailHeaderProps {
  book: LibraryBook;
  busy: boolean;
  allReviewed: boolean;
  confirmPublish: boolean;
  unitCount: number | null;
  reviewedCount: number;
  pipelineCount: number;
  savedOnlyCount: number;
  showSpecials: boolean;
  showContents: boolean;
  onRefresh: () => void;
  onReviewSpecials: () => void;
  onEditContents: () => void;
  onPublish: () => void;
  onCancelPublish: () => void;
  onAskPublish: () => void;
}

/** Title, status, and the publish gate for one book. */
export const BookDetailHeader = ({
  book,
  busy,
  allReviewed,
  confirmPublish,
  unitCount,
  reviewedCount,
  pipelineCount,
  savedOnlyCount,
  showSpecials,
  showContents,
  onRefresh,
  onReviewSpecials,
  onEditContents,
  onPublish,
  onCancelPublish,
  onAskPublish,
}: BookDetailHeaderProps): ReactElement => (
  <div className="flex flex-wrap items-start justify-between gap-4">
    <div className="min-w-0">
      <LibraryBackLink href="/admin/library">Library</LibraryBackLink>
      <div className="mt-2 flex items-start gap-4 coarse:mt-0">
        <BookCover
          url={book.coverImageUrl}
          width={72}
          height={96}
          className="h-24 w-[72px]"
          eager
        />
        <div className="min-w-0">
          <h2
            lang={book.language}
            className="break-words text-2xl font-bold tracking-tight"
          >
            {book.title}
          </h2>
          <p className="mt-1 font-mono text-xs text-[var(--text-secondary)]">
            {shelfLine(book)}
          </p>
          {book.authors.length > 0 ? (
            <p className="mt-1 break-words text-sm text-[var(--text-secondary)]">
              {book.authors.join(", ")}
            </p>
          ) : null}
          <a
            href={book.sourcePdfUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-flex text-sm text-[var(--text-secondary)] underline decoration-[var(--border-control)] underline-offset-4 hover:text-[var(--accent-ink)] coarse:min-h-[44px] coarse:items-center"
          >
            Original PDF
          </a>
        </div>
      </div>
    </div>
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <div className="flex flex-wrap items-center gap-3">
        <StatusPill status={book.status} label={bookStatusLabel(book.status)} />
        <Button
          variant="ghost"
          size="icon"
          aria-label="Refresh"
          title="Refresh"
          onClick={onRefresh}
        >
          <RefreshIcon />
        </Button>
        {showSpecials ? (
          <Button variant="secondary" disabled={busy} onClick={onReviewSpecials}>
            Review special pages
          </Button>
        ) : null}
        {showContents ? (
          <Button variant="ghost" disabled={busy} onClick={onEditContents}>
            Edit TOC
          </Button>
        ) : null}
        {confirmPublish ? (
          <>
            <Button onClick={onPublish} disabled={busy}>
              {unitCount !== null
                ? `Publish ${unitCount} ${unitCount === 1 ? "unit" : "units"}`
                : "Publish"}
            </Button>
            <Button variant="ghost" disabled={busy} onClick={onCancelPublish}>
              Cancel
            </Button>
          </>
        ) : (
          <Button
            onClick={onAskPublish}
            disabled={!allReviewed || busy}
            aria-describedby={allReviewed ? undefined : "publish-gate"}
          >
            Publish
          </Button>
        )}
      </div>
      {allReviewed ? null : (
        <p
          id="publish-gate"
          className="font-mono text-xs tabular-nums text-[var(--text-secondary)]"
        >
          {reviewedCount} of {pipelineCount} digitized pages reviewed
          {savedOnlyCount > 0 ? ` · ${savedOnlyCount} saved only` : ""}
        </p>
      )}
    </div>
  </div>
);
