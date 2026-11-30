// @vitest-environment jsdom

import type { BookOutline } from "@/lib/book-outline";
import type { LibraryBook } from "@/lib/catalog";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import "@testing-library/jest-dom/vitest";

import { ContentsEditor } from "./contents-editor";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const book = (contentsOutline: LibraryBook["contentsOutline"]): LibraryBook =>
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

const outline = {
  units: [],
  body: [
    {
      orderIndex: 0,
      header: {
        title: "Rivers",
        level: 1,
        pageStart: 1,
        pageEnd: 4,
        pageStartLabel: "1",
        pageEndLabel: "4",
        kind: "body",
      },
      body: [],
    },
  ],
  matter: [],
  contents: null,
  printed: new Map(),
  unitOfPage: new Map(),
  pageRoles: new Map(),
} as BookOutline;

const renderEditor = (
  onClose: () => void,
  contentsOutline: LibraryBook["contentsOutline"],
): void => {
  render(
    <ContentsEditor
      book={book(contentsOutline)}
      outline={outline}
      open
      onClose={onClose}
      onSaved={async () => undefined}
    />,
  );
};

describe("ContentsEditor", () => {
  it("asks before closing a changed outline and stays open when cancelled", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    vi.spyOn(window, "confirm").mockReturnValue(false);
    renderEditor(onClose, null);
    await user.type(screen.getByRole("textbox", { name: "Title" }), " more");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(window.confirm).toHaveBeenCalledWith(
      "Close without saving? Unsaved edits will be lost.",
    );
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "Contents" })).toBeInTheDocument();
  });

  it("closes a changed outline when the discard is confirmed", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    renderEditor(onClose, null);
    await user.type(screen.getByRole("textbox", { name: "Title" }), " more");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("asks before clearing a saved outline and does not send the request when cancelled", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(window, "confirm").mockReturnValue(false);
    renderEditor(vi.fn(), [{ title: "Rivers", level: 1, printedPage: "1" }]);
    await user.click(screen.getByRole("button", { name: "Clear saved outline" }));
    expect(window.confirm).toHaveBeenCalledWith(
      "Clear the saved outline? The contents list falls back to the headings in the book.",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
