"use client";

import { pageRoleLabel } from "@oku/shared-types";
import type { PageRole } from "@oku/shared-types";
import { Button, StatusPill } from "@oku/ui";
import type { StatusTone } from "@oku/ui";
import Link from "next/link";
import { memo, type ReactElement } from "react";
import { pageStatusLabel } from "@/lib/page-label";

interface BookPageCellProps {
  bookId: string;
  pageNumber: number;
  status: StatusTone;
  pageRole: PageRole;
  label: string;
  busy: boolean;
  onRetry: (pageNumber: number) => void;
}

const BookPageCell = memo(function BookPageCell({
  bookId,
  pageNumber,
  status,
  pageRole,
  label,
  busy,
  onRetry,
}: BookPageCellProps): ReactElement {
  const name = pageStatusLabel(status);
  return (
    <li className="relative flex flex-col gap-2 border-b border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 transition-colors [content-visibility:auto] [contain-intrinsic-block-size:auto_8rem] hover:bg-[var(--bg-hover)] active:bg-[var(--bg-hover)]">
      <div className="flex items-center justify-between gap-2">
        <Link
          href={`/admin/library/${bookId}/pages/${pageNumber}`}
          aria-label={`${label}, ${name}`}
          className="font-mono text-sm font-semibold tabular-nums after:absolute after:inset-0"
        >
          {label}
        </Link>
        <span className="whitespace-nowrap">
          <StatusPill status={status} label={name} />
        </span>
      </div>
      {pageRole !== "body" ? (
        <p className="relative z-10 text-xs text-[var(--text-secondary)]">
          {pageRoleLabel(pageRole)}
        </p>
      ) : null}
      {status === "failed" || status === "stored" ? (
        <Button
          className="relative z-10 w-full"
          variant="ghost"
          size="sm"
          disabled={busy}
          onClick={() => onRetry(pageNumber)}
        >
          {status === "stored" ? "Digitize" : "Retry"}
        </Button>
      ) : null}
    </li>
  );
});

export interface BookGridPage {
  id: string;
  pageNumber: number;
  status: StatusTone;
  pageRole: PageRole;
  label: string;
}

interface BookPageGridProps {
  bookId: string;
  pages: BookGridPage[];
  totalCount: number;
  openCount: number;
  reviewedCount: number;
  pipelineCount: number;
  showingOpen: boolean;
  busy: boolean;
  onFilter: (filter: "open" | "all") => void;
  onRetry: (pageNumber: number) => void;
}

/** The page index. Cells bail out when their own status has not changed. */
export const BookPageGrid = ({
  bookId,
  pages,
  totalCount,
  openCount,
  reviewedCount,
  pipelineCount,
  showingOpen,
  busy,
  onFilter,
  onRetry,
}: BookPageGridProps): ReactElement => (
  <section className="mt-11" aria-labelledby="pages-heading">
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h3 id="pages-heading" className="text-lg font-semibold">
          Pages
        </h3>
        {openCount > 0 ? (
          <div role="group" aria-label="Which pages" className="flex gap-3 text-sm">
            <button
              type="button"
              aria-pressed={showingOpen}
              onClick={() => onFilter("open")}
              className={`coarse:min-h-[44px] ${showingOpen ? "font-semibold text-[var(--text-primary)]" : "text-[var(--text-secondary)]"}`}
            >
              Needs review
            </button>
            <button
              type="button"
              aria-pressed={!showingOpen}
              onClick={() => onFilter("all")}
              className={`coarse:min-h-[44px] ${showingOpen ? "text-[var(--text-secondary)]" : "font-semibold text-[var(--text-primary)]"}`}
            >
              All
            </button>
          </div>
        ) : null}
      </div>
      <p className="font-mono text-xs tabular-nums text-[var(--text-secondary)]">
        {reviewedCount}/{pipelineCount || totalCount} reviewed
      </p>
    </div>
    {totalCount === 0 ? (
      <p className="mt-4 border-t border-[var(--border-hairline)] pt-4 text-sm text-[var(--text-secondary)]">
        No pages yet.
      </p>
    ) : (
      <ol className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(188px,1fr))] border-l border-t border-[var(--border-hairline)]">
        {pages.map((page) => (
          <BookPageCell
            key={page.id}
            bookId={bookId}
            pageNumber={page.pageNumber}
            status={page.status}
            pageRole={page.pageRole}
            label={page.label}
            busy={busy}
            onRetry={onRetry}
          />
        ))}
      </ol>
    )}
  </section>
);
