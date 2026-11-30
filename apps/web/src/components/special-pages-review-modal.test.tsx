// @vitest-environment jsdom

import type { PageExtractedJson } from "@oku/shared-types";
import type { BookDetail, BookPageSummary } from "@/lib/book-detail";
import type { LibraryBook } from "@/lib/catalog";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import "@testing-library/jest-dom/vitest";

import { SpecialPagesReviewModal } from "./special-pages-review-modal";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const book = (
  contentsOutline: LibraryBook["contentsOutline"],
): LibraryBook =>
  ({
    id: "book-1",
    countryCode: "KG",
    categoryId: "history",
    subcategoryId: "00000000-0000-0000-0000-000000000001",
    isSchoolTextbook: false,
    grade: null,
    publishedYear: 1999,
    authors: ["Ada"],
    language: "ky",
    title: "Geography",
    sourcePdfUrl: "https://example.com/book.pdf",
    coverImageUrl: null,
    isCanonical: true,
    status: "review",
    digitizePageStart: 1,
    digitizePageEnd: 10,
    contentsOutline,
    bodyConversionQueued: false,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    categoryName: "History",
    subcategoryName: "Geography",
  }) as LibraryBook;

const extracted = (
  pageNumber: number,
  extra: Partial<PageExtractedJson> = {},
): PageExtractedJson => ({
  pageNumber,
  printedPage: null,
  continuesFromPrevious: false,
  blocks: [
    {
      id: `text-${pageNumber}`,
      type: "markdown",
      markdown: pageNumber === 1 ? "Cover line" : "",
    },
  ],
  warnings: [],
  model: "manual",
  extractedAt: "2026-11-29T00:00:00.000Z",
  ...extra,
});

const summary = (
  pageNumber: number,
  pageRole: BookPageSummary["pageRole"],
  status: BookPageSummary["status"],
  json: PageExtractedJson | null,
): BookPageSummary => ({
  id: `page-${pageNumber}`,
  bookId: "book-1",
  pageNumber,
  pageRole,
  rawImageUrl: null,
  status,
  errorMessage: null,
  stage: null,
  updatedAt: "2026-11-29T00:00:00.000Z",
  extractedJson: json,
});

const detailFor = (contentsOutline: LibraryBook["contentsOutline"]): BookDetail => ({
  book: book(contentsOutline),
  jobs: [],
  outline: {
    contents: null,
    printed: [],
    unitOfPage: [],
    pageRoles: [],
    units: [],
  },
  pages: [
    summary(
      1,
      "cover",
      "reviewed",
      extracted(1, {
        coverMeta: {
          title: "From cover",
          authors: ["Ada"],
          publishedYear: 1999,
        },
      }),
    ),
    summary(2, "table_of_contents", "reviewed", extracted(2)),
    summary(3, "body", "stored", null),
  ],
});

const renderModal = (
  onClose: () => void,
  onSaved: () => Promise<void> = async () => undefined,
  contentsOutline: LibraryBook["contentsOutline"] = null,
): void => {
  render(
    <SpecialPagesReviewModal
      book={book(contentsOutline)}
      detail={detailFor(contentsOutline)}
      open
      onClose={onClose}
      onSaved={onSaved}
    />,
  );
};

describe("SpecialPagesReviewModal", () => {
  it("asks before closing dirty cover text and stays open when cancelled", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    vi.spyOn(window, "confirm").mockReturnValue(false);
    renderModal(onClose);
    await user.click(screen.getByRole("tab", { name: "Cover" }));
    await user.type(screen.getByRole("textbox", { name: "Markdown" }), " more");
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(window.confirm).toHaveBeenCalledWith(
      "Close without saving? Unsaved edits will be lost.",
    );
    expect(onClose).not.toHaveBeenCalled();
    expect(
      screen.getByRole("dialog", { name: "Review special pages" }),
    ).toBeInTheDocument();
  });

  it("asks before closing a dirty contents list and stays open when cancelled", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    vi.spyOn(window, "confirm").mockReturnValue(false);
    renderModal(onClose, async () => undefined, [
      { title: "Rivers", level: 1, printedPage: "3" },
    ]);
    await user.type(screen.getByRole("textbox", { name: "Title" }), " more");
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(window.confirm).toHaveBeenCalledWith(
      "Close without saving? Unsaved edits will be lost.",
    );
    expect(onClose).not.toHaveBeenCalled();
    expect(
      screen.getByRole("dialog", { name: "Review special pages" }),
    ).toBeInTheDocument();
  });

  it("asks before syncing cover metadata and does not send the request when cancelled", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(window, "confirm").mockReturnValue(false);
    renderModal(vi.fn());
    await user.click(screen.getByRole("tab", { name: "Cover" }));
    await user.click(screen.getByRole("button", { name: "Sync cover metadata" }));
    expect(window.confirm).toHaveBeenCalledWith(
      "Replace the book’s title, authors, and year with the ones read from the cover?",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("posts the current outline and marks specials reviewed, then closes", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onSaved = vi.fn(async () => undefined);
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({}),
    }));
    vi.stubGlobal("fetch", fetchMock);
    renderModal(onClose, onSaved, [
      { title: "Rivers", level: 1, printedPage: "3" },
    ]);
    await user.click(
      screen.getByRole("button", { name: "Approve & convert body (1)" }),
    );
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/admin/books/book-1/convert-body");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({
      contentsOutline: [{ title: "Rivers", level: 1, printedPage: "3" }],
      markSpecialsReviewed: true,
    });
  });

  it("shows the error and stays open when body conversion fails", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const fetchMock = vi.fn(async () => ({
      ok: false,
      status: 500,
      json: async () => ({ error: "Could not queue the body" }),
    }));
    vi.stubGlobal("fetch", fetchMock);
    renderModal(onClose, async () => undefined, [
      { title: "Rivers", level: 1, printedPage: "3" },
    ]);
    await user.click(
      screen.getByRole("button", { name: "Approve & convert body (1)" }),
    );
    expect(await screen.findByText("Could not queue the body")).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(
      screen.getByRole("dialog", { name: "Review special pages" }),
    ).toBeInTheDocument();
  });
});
