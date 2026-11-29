"use client";

import { Notice } from "@oku/ui";
import type { NoticeState } from "@oku/ui";
import { useParams } from "next/navigation";
import type { ReactElement } from "react";
import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { AdminGate } from "@/components/admin-gate";
import { BookDetailHeader } from "@/components/book-detail-header";
import { BookIngestionJobs } from "@/components/book-ingestion-jobs";
import { BookPageGrid } from "@/components/book-page-grid";
import { BookUnitIndex } from "@/components/book-unit-index";
import { LibraryLoadState } from "@/components/library-load-state";
import { failureText, isTimeout, NETWORK_MESSAGE, readJson } from "@/lib/admin-request";
import { useBookOutline } from "@/lib/book-outline";
import { pageLabel } from "@/lib/page-label";
import { useBookDetail } from "@/lib/use-book-detail";

const ContentsEditor = dynamic(
  () =>
    import("@/components/contents-editor").then((mod) => mod.ContentsEditor),
);

const SpecialPagesReviewModal = dynamic(
  () =>
    import("@/components/special-pages-review-modal").then(
      (mod) => mod.SpecialPagesReviewModal,
    ),
);

const LOAD_FAILED = "Failed to load book";

const BookDetailPage = (): ReactElement => {
  const params = useParams<{ bookId: string }>();
  const bookId = params.bookId;
  const { data, failed, refresh } = useBookDetail(bookId, { poll: true });
  const outline = useBookOutline(data);
  const [message, setMessage] = useState<NoticeState | null>(null);
  const [busy, setBusy] = useState(false);
  const [pageFilter, setPageFilter] = useState<"open" | "all">("open");
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [reviewSpecials, setReviewSpecials] = useState(false);
  const [editContents, setEditContents] = useState(false);
  const specialsOpenedFor = useRef<string | null>(null);

  useEffect(() => {
    const bookId = data?.book.id;
    if (!bookId || data.book.bodyConversionQueued !== false) return;
    if (specialsOpenedFor.current === bookId) return;
    specialsOpenedFor.current = bookId;
    setReviewSpecials(true);
  }, [data?.book.id, data?.book.bodyConversionQueued]);

  useLayoutEffect(() => {
    return () => {
      setReviewSpecials(false);
      setEditContents(false);
      setConfirmPublish(false);
    };
  }, []);

  const retryPage = useCallback(async (pageNumber: number): Promise<void> => {
    setBusy(true);
    try {
      const response = await fetch(
        `/api/admin/books/${bookId}/pages/${pageNumber}/retry`,
        {
          method: "POST",
          body: JSON.stringify({}),
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(20_000),
        },
      );
      const json = (await readJson<{ error?: string }>(response)) ?? {};
      if (!response.ok) {
        setMessage({
          text: json.error ?? failureText(response.status, "Retry failed"),
          tone: "error",
        });
        return;
      }
      setMessage({ text: `Queued retry for page ${pageNumber}`, tone: "info" });
      await refresh();
    } catch (caught) {
      setMessage({
        text: isTimeout(caught) ? "Retry took too long. Try again." : NETWORK_MESSAGE,
        tone: "error",
      });
    } finally {
      setBusy(false);
    }
  }, [bookId, refresh]);

  const retryJob = useCallback(async (jobId: string): Promise<void> => {
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/jobs/${jobId}/retry`, {
        method: "POST",
        signal: AbortSignal.timeout(20_000),
      });
      const json = (await readJson<{ error?: string }>(response)) ?? {};
      if (!response.ok) {
        setMessage({
          text: json.error ?? failureText(response.status, "Job retry failed"),
          tone: "error",
        });
        return;
      }
      setMessage({
        text: "Queued job retry for failed/extracted pages",
        tone: "info",
      });
      await refresh();
    } catch (caught) {
      setMessage({
        text: isTimeout(caught)
          ? "Job retry took too long. Try again."
          : NETWORK_MESSAGE,
        tone: "error",
      });
    } finally {
      setBusy(false);
    }
  }, [refresh]);

  const publish = async (): Promise<void> => {
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/books/${bookId}/publish`, {
        method: "POST",
        signal: AbortSignal.timeout(20_000),
      });
      const json = (await readJson<{ unitCount?: number; error?: string }>(response)) ?? {};
      if (!response.ok) {
        setMessage({
          text: json.error ?? failureText(response.status, "Publish failed"),
          tone: "error",
        });
        return;
      }
      setConfirmPublish(false);
      setMessage({
        text: `Published ${json.unitCount} ${json.unitCount === 1 ? "unit" : "units"}`,
        tone: "info",
      });
      await refresh();
    } catch (caught) {
      setMessage({
        text: isTimeout(caught) ? "Publish took too long. Try again." : NETWORK_MESSAGE,
        tone: "error",
      });
    } finally {
      setBusy(false);
    }
  };

  // Saved-only pages stay on the book; review and publish count digitized ones.
  const pipelinePages = data
    ? data.pages.filter((page) => page.status !== "stored")
    : [];
  const reviewedCount = pipelinePages.filter(
    (page) => page.status === "reviewed",
  ).length;
  const allReviewed =
    pipelinePages.length > 0 && reviewedCount === pipelinePages.length;
  const openPages = pipelinePages.filter((page) => page.status !== "reviewed");
  const showingOpen = pageFilter === "open" && openPages.length > 0;
  const visiblePages = data ? (showingOpen ? openPages : data.pages) : [];
  const gridPages = visiblePages.map((page) => ({
    id: page.id,
    pageNumber: page.pageNumber,
    status: page.status,
    pageRole: page.pageRole,
    label: pageLabel(page.pageNumber, outline?.printed.get(page.pageNumber)),
  }));
  const notice = message ?? (failed ? { text: LOAD_FAILED, tone: "error" as const } : null);

  return (
    <AdminGate>
      {!data ? (
        failed ? (
          <LibraryLoadState
            error={LOAD_FAILED}
            onRetry={() => void refresh()}
          />
        ) : (
          <LibraryLoadState loadingLabel="Loading book…" />
        )
      ) : (
        <div>
          <BookDetailHeader
            book={data.book}
            busy={busy}
            allReviewed={allReviewed}
            confirmPublish={confirmPublish}
            unitCount={outline ? outline.units.length : null}
            reviewedCount={reviewedCount}
            pipelineCount={pipelinePages.length}
            savedOnlyCount={data.pages.length - pipelinePages.length}
            showSpecials={data.book.bodyConversionQueued === false}
            showContents={Boolean(outline?.contents && outline.contents.length > 0)}
            onRefresh={() => void refresh()}
            onReviewSpecials={() => setReviewSpecials(true)}
            onEditContents={() => setEditContents(true)}
            onPublish={() => void publish()}
            onCancelPublish={() => setConfirmPublish(false)}
            onAskPublish={() => setConfirmPublish(true)}
          />
          {notice ? (
            <Notice tone={notice.tone} className="mt-4">
              {notice.text}
            </Notice>
          ) : null}

          <BookIngestionJobs jobs={data.jobs} busy={busy} onRetry={(jobId) => void retryJob(jobId)} />

          <BookPageGrid
            bookId={bookId}
            pages={gridPages}
            totalCount={data.pages.length}
            openCount={openPages.length}
            reviewedCount={reviewedCount}
            pipelineCount={pipelinePages.length}
            showingOpen={showingOpen}
            busy={busy}
            onFilter={setPageFilter}
            onRetry={(pageNumber) => void retryPage(pageNumber)}
          />

          {outline ? (
            <BookUnitIndex
              bookId={bookId}
              language={data.book.language}
              published={data.book.status === "published"}
              outline={outline}
            />
          ) : null}

          {reviewSpecials ? (
            <SpecialPagesReviewModal
              book={data.book}
              detail={data}
              open
              onClose={() => setReviewSpecials(false)}
              onSaved={refresh}
            />
          ) : null}
          {outline ? (
            <ContentsEditor
              book={data.book}
              outline={outline}
              open={editContents}
              onClose={() => setEditContents(false)}
              onSaved={refresh}
            />
          ) : null}
        </div>
      )}
    </AdminGate>
  );
};

const BookDetailRoute = (): ReactElement => (
  <Suspense fallback={<LibraryLoadState loadingLabel="Loading book…" />}>
    <BookDetailPage />
  </Suspense>
);

export default BookDetailRoute;
