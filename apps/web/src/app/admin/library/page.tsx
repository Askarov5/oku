"use client";

import type { BookStatus } from "@oku/shared-types";
import {
  Button,
  Notice,
  PencilIcon,
  RefreshIcon,
  TrashIcon,
} from "@oku/ui";
import type { NoticeState } from "@oku/ui";
import Link from "next/link";
import type { CSSProperties, ReactElement } from "react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  NETWORK_MESSAGE,
  SESSION_MESSAGE,
  failureText,
  isTimeout,
  readJson,
} from "@/lib/admin-request";
import { AdminDialog } from "@oku/ui/dialog";
import { AdminGate } from "@/components/admin-gate";
import { BookCover } from "@/components/book-cover";
import { LibraryLoadState } from "@/components/library-load-state";
import { BookForm, EMPTY_BOOK_FORM, bookFormInitial } from "@/components/book-form";
import type { BookFormDraft } from "@/components/book-form";
import { ExtractionModelCard } from "@/components/extraction-model-card";
import { LibraryFilters } from "@/components/library-filters";
import type { Category, LibraryBook, LibraryShelfQuery } from "@/lib/catalog";
import {
  EMPTY_SHELF_QUERY,
  bookStatusLabel,
  filterLibrary,
  gradesOnShelf,
  languageName,
} from "@/lib/catalog";
import type { LibraryCatalog, LibrarySession } from "@/lib/library-session";
import { forgetBookDetail } from "@/lib/use-book-detail";

type LoadError = "network" | "unauthorized" | "failed";

interface LibraryShelfProps {
  catalog: LibraryCatalog;
  model: LibrarySession["model"];
}

const editButtonId = (bookId: string): string => `edit-${bookId}`;
const deleteButtonId = (bookId: string): string => `delete-${bookId}`;

interface BookMark {
  letter: "P" | "R" | "D";
  name: string;
  style: CSSProperties;
}

/* P is the published plate, R is in review, D is still a draft. */
const BOOK_MARK: Record<BookStatus, BookMark> = {
  published: {
    letter: "P",
    name: bookStatusLabel("published"),
    style: {
      color: "var(--status-reviewed-on)",
      borderColor: "var(--status-reviewed-fill)",
      backgroundColor: "var(--status-reviewed-fill)",
    },
  },
  review: {
    letter: "R",
    name: bookStatusLabel("review"),
    style: {
      color: "var(--status-extracted)",
      borderColor: "var(--status-extracted)",
      backgroundColor: "transparent",
    },
  },
  draft: {
    letter: "D",
    name: bookStatusLabel("draft"),
    style: {
      color: "var(--status-pending)",
      borderColor: "var(--status-pending-line)",
      backgroundColor: "transparent",
    },
  },
};

interface BookStatusMarkProps {
  status: BookStatus;
}

const BookStatusMark = ({ status }: BookStatusMarkProps): ReactElement => {
  const mark = BOOK_MARK[status];
  return (
    <span
      title={mark.name}
      style={mark.style}
      className="inline-flex size-8 shrink-0 items-center justify-center rounded-[var(--rounded-xs)] border font-[family-name:var(--font-mono)] text-sm font-medium leading-none"
    >
      <span aria-hidden="true">{mark.letter}</span>
      <span className="sr-only">{mark.name}</span>
    </span>
  );
};

const ShelfFacts = ({ book }: { book: LibraryBook }): ReactElement => (
  <p className="mt-1.5 text-xs leading-5 text-[var(--text-secondary)]">
    {languageName(book.language)}
    <span aria-hidden="true"> · </span>
    {book.categoryName}
    <span aria-hidden="true"> · </span>
    {book.subcategoryName}
    {(book.isSchoolTextbook && book.grade !== null) || book.publishedYear !== null ? (
      <span className="whitespace-nowrap">
        {book.isSchoolTextbook && book.grade !== null ? (
          <>
            <span aria-hidden="true"> · </span>
            <span className="font-[family-name:var(--font-mono)] tabular-nums">
              {`grade\u00A0${book.grade}`}
            </span>
          </>
        ) : null}
        {book.publishedYear !== null ? (
          <>
            <span aria-hidden="true"> · </span>
            <span className="font-[family-name:var(--font-mono)] tabular-nums">
              {book.publishedYear}
            </span>
          </>
        ) : null}
      </span>
    ) : null}
  </p>
);

interface LibraryBookRowProps {
  book: LibraryBook;
  selected: boolean;
  /** Upload, save, or any delete is in flight, so this row's actions wait. */
  actionsLocked: boolean;
  deleting: boolean;
  onEdit: () => void;
  onDelete: () => void;
}

const LibraryBookRow = ({
  book,
  selected,
  actionsLocked,
  deleting,
  onEdit,
  onDelete,
}: LibraryBookRowProps): ReactElement => (
  <li
    aria-busy={deleting || undefined}
    className={`relative grid grid-cols-[3rem_minmax(0,1fr)] items-start gap-x-4 gap-y-2 px-4 py-4 transition-colors sm:grid-cols-[3rem_minmax(0,1fr)_auto] sm:items-center sm:gap-x-5 sm:px-5 ${
      selected
        ? "bg-[var(--bg-hover)] shadow-[inset_1px_0_0_var(--accent-primary)]"
        : "hover:bg-[var(--bg-hover)] active:bg-[var(--bg-hover)]"
    } ${deleting ? "opacity-60" : ""}`}
  >
    <BookCover
      url={book.coverImageUrl}
      width={48}
      height={72}
      className="col-start-1 row-start-1 row-span-2 h-[4.5rem] w-12 self-start sm:row-span-1 sm:self-center"
    />
    <div className="col-start-2 row-start-1 min-w-0">
      <div className="absolute right-4 top-4 z-10 sm:hidden">
        <BookStatusMark status={book.status} />
      </div>
      <div className="pr-10 sm:pr-0">
        <Link
          lang={book.language}
          className="block break-words text-lg font-semibold leading-snug tracking-[-0.01em] after:absolute after:inset-0 hover:text-[var(--accent-ink)]"
          href={`/admin/library/${book.id}`}
        >
          {book.title}
        </Link>
        {book.authors.length > 0 ? (
          <p
            lang={book.language}
            className="mt-0.5 break-words text-sm leading-5 text-[var(--text-secondary)]"
          >
            {book.authors.join(", ")}
          </p>
        ) : null}
        <ShelfFacts book={book} />
      </div>
    </div>
    <div className="relative z-10 col-start-2 row-start-2 flex items-center justify-end gap-2 sm:col-start-3 sm:row-start-1 sm:self-center">
      <div className="hidden sm:block">
        <BookStatusMark status={book.status} />
      </div>
      <Button
        variant={selected ? "secondary" : "ghost"}
        size="icon"
        id={editButtonId(book.id)}
        aria-label={`Edit ${book.title}`}
        title="Edit"
        aria-pressed={selected}
        aria-controls="book-form"
        disabled={actionsLocked}
        onClick={onEdit}
      >
        <PencilIcon />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        id={deleteButtonId(book.id)}
        aria-label={deleting ? `Deleting ${book.title}` : `Delete ${book.title}`}
        title={deleting ? "Deleting…" : "Delete"}
        disabled={actionsLocked}
        onClick={onDelete}
      >
        <TrashIcon />
      </Button>
    </div>
  </li>
);

const loadErrorText = (error: LoadError): string => {
  if (error === "network") return NETWORK_MESSAGE;
  if (error === "unauthorized") return SESSION_MESSAGE;
  return "The library could not be loaded. Refresh to try again.";
};

interface DeleteBookDialogProps {
  book: LibraryBook;
  deleting: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

const DeleteBookDialog = ({
  book,
  deleting,
  error,
  onCancel,
  onConfirm,
}: DeleteBookDialogProps): ReactElement => (
  <AdminDialog
    titleId="delete-book-title"
    title="Delete book"
    maxWidth="lg"
    busy={deleting}
    onClose={onCancel}
    footer={
      <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] px-4 py-3">
        <Button type="button" disabled={deleting} onClick={onConfirm}>
          {deleting ? "Deleting…" : "Delete book"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={deleting}
          autoFocus
          onClick={onCancel}
        >
          Cancel
        </Button>
      </div>
    }
  >
    <div className="px-4 py-4">
      <p className="text-sm leading-6">
        Delete “{book.title}”? This removes the book, its pages, and the original PDF.
      </p>
      {error ? (
        <Notice tone="error" className="mt-3">
          {error}
        </Notice>
      ) : null}
    </div>
  </AdminDialog>
);

const LibraryLoadError = ({ error }: { error: LoadError }): ReactElement => (
  <LibraryLoadState
    className="mt-4"
    error={loadErrorText(error)}
    extra={
      error === "unauthorized" ? (
        <Button onClick={() => window.location.reload()}>Reload</Button>
      ) : null
    }
  />
);

interface LibraryBookListProps {
  books: LibraryBook[];
  categories: Category[];
  editingId: string | null;
  actionsLocked: boolean;
  deletingId: string | null;
  loadError: LoadError | null;
  onEdit: (bookId: string) => void;
  onDelete: (book: LibraryBook, focusId: string) => void;
}

/** Filters live here so a keystroke does not re-render the upload form. */
const LibraryBookList = ({
  books,
  categories,
  editingId,
  actionsLocked,
  deletingId,
  loadError,
  onEdit,
  onDelete,
}: LibraryBookListProps): ReactElement => {
  const [query, setQuery] = useState<LibraryShelfQuery>(EMPTY_SHELF_QUERY);
  const shown = filterLibrary(books, query);
  const grades = gradesOnShelf(books);
  return (
    <>
      {loadError ? <LibraryLoadError error={loadError} /> : null}
      <LibraryFilters
        query={query}
        categories={categories}
        grades={grades}
        shown={shown.length}
        total={books.length}
        onChange={setQuery}
        onClear={() => setQuery(EMPTY_SHELF_QUERY)}
      />
      {shown.length === 0 ? (
        <p
          role="status"
          className="mt-6 border-t border-[var(--border-hairline)] pt-6 text-[var(--text-secondary)]"
        >
          No books match. Clear the filters to see every book.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-[var(--border-hairline)] overflow-hidden rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
          {shown.map((book) => (
            <LibraryBookRow
              key={book.id}
              book={book}
              selected={editingId === book.id}
              actionsLocked={actionsLocked}
              deleting={deletingId === book.id}
              onEdit={() => onEdit(book.id)}
              onDelete={() => {
                const index = shown.findIndex((item) => item.id === book.id);
                const neighbor = shown[index + 1] ?? shown[index - 1] ?? null;
                onDelete(
                  book,
                  neighbor ? editButtonId(neighbor.id) : "library-heading",
                );
              }}
            />
          ))}
        </ul>
      )}
    </>
  );
};

const LibraryShelf = ({ catalog, model }: LibraryShelfProps): ReactElement => {
  const [books, setBooks] = useState<LibraryBook[]>(catalog.books);
  const [categories, setCategories] = useState<Category[]>(catalog.categories);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formEpoch, setFormEpoch] = useState(0);
  const [busy, setBusy] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<LibraryBook | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [message, setMessage] = useState<NoticeState | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<LoadError | null>(null);
  const loadSeq = useRef(0);
  const mounted = useRef(true);
  const focusAfter = useRef<string | null>(null);
  const deleteFocus = useRef("library-heading");
  const deleteLock = useRef(false);

  const loadBooks = useCallback(async (): Promise<boolean> => {
    const seq = ++loadSeq.current;
    setLoading(true);
    setLoadError(null);
    try {
      const response = await fetch("/api/admin/books", {
        signal: AbortSignal.timeout(20_000),
      });
      if (!mounted.current || seq !== loadSeq.current) return false;
      if (!response.ok) {
        setLoadError(response.status === 401 ? "unauthorized" : "failed");
        return false;
      }
      const data = await readJson<LibraryCatalog>(response);
      if (!mounted.current || seq !== loadSeq.current) return false;
      if (
        !data ||
        !Array.isArray(data.books) ||
        !Array.isArray(data.categories)
      ) {
        setLoadError("failed");
        return false;
      }
      setBooks(data.books);
      setCategories(data.categories);
      return true;
    } catch (caught) {
      if (!mounted.current || seq !== loadSeq.current) return false;
      setLoadError(isTimeout(caught) ? "failed" : "network");
      return false;
    } finally {
      if (mounted.current && seq === loadSeq.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useLayoutEffect(() => {
    return () => {
      setEditingId(null);
      setPendingDelete(null);
      setDeleteError(null);
      setFormEpoch((epoch) => epoch + 1);
    };
  }, []);

  useLayoutEffect(() => {
    const id = focusAfter.current;
    if (!id) return;
    const node = document.getElementById(id);
    if (!node) return;
    focusAfter.current = null;
    node.focus({ focusVisible: true } as FocusOptions);
  });

  const editing = books.find((book) => book.id === editingId) ?? null;

  useEffect(() => {
    if (!editingId) {
      return;
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("book-form")?.scrollIntoView({
      behavior: reduce ? "auto" : "smooth",
      block: "nearest",
    });
  }, [editingId]);

  const openEdit = (bookId: string): void => {
    setSaved(null);
    setMessage(null);
    setEditingId(bookId);
  };

  const cancelEdit = (): void => {
    if (editingId) focusAfter.current = editButtonId(editingId);
    setMessage(null);
    setEditingId(null);
  };

  const uploadBook = async (draft: BookFormDraft): Promise<void> => {
    if (!draft.file) {
      setMessage({ text: "Choose a PDF first", tone: "error" });
      return;
    }
    setBusy(true);
    setMessage(null);

    const form = new FormData();
    form.set("file", draft.file);
    form.set("title", draft.title);
    draft.authors.forEach((name) => {
      const trimmed = name.trim();
      if (trimmed) form.append("authors", trimmed);
    });
    form.set("language", draft.language);
    form.set("categoryId", draft.categoryId);
    form.set("subcategoryId", draft.subcategoryId);
    if (draft.subcategoryId === "new") {
      form.set("newSubcategory", draft.newSubcategory);
    }
    form.set("schoolTextbook", draft.schoolTextbook ? "true" : "false");
    if (draft.schoolTextbook) form.set("grade", draft.grade);
    if (draft.publishedYear.trim()) {
      form.set("publishedYear", draft.publishedYear.trim());
    }
    if (draft.pageStart) form.set("pageStart", draft.pageStart);
    if (draft.pageEnd) form.set("pageEnd", draft.pageEnd);
    form.set("roleCover", draft.pageRoles.cover);
    form.set("roleTableOfContents", draft.pageRoles.tableOfContents);
    form.set("roleGlossary", draft.pageRoles.glossary);
    form.set("roleAppendices", draft.pageRoles.appendices);
    form.set("roleAnswers", draft.pageRoles.answers);
    // The first page as an image, saved next to the original PDF.
    if (draft.cover) form.set("cover", draft.cover, "cover");

    let response: Response;
    try {
      response = await fetch("/api/admin/books", {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(120_000),
      });
    } catch (caught) {
      setBusy(false);
      setMessage({
        text: isTimeout(caught)
          ? "The upload took too long. Try again."
          : NETWORK_MESSAGE,
        tone: "error",
      });
      return;
    }
    const data = (await readJson<{
      bookId?: string;
      error?: string;
      totalPages?: number;
      pageStart?: number;
      pageEnd?: number;
      bodyConversionQueued?: boolean;
      specialPageCount?: number;
    }>(response)) ?? {};

    setBusy(false);
    if (!response.ok) {
      setMessage({
        text: data.error ?? failureText(response.status, "Upload failed"),
        tone: "error",
      });
      return;
    }

    const saved =
      data.totalPages === undefined
        ? null
        : `${data.totalPages} ${data.totalPages === 1 ? "page" : "pages"}`;
    const specials =
      data.bodyConversionQueued === false && data.specialPageCount
        ? ` Extracting ${data.specialPageCount} special ${data.specialPageCount === 1 ? "page" : "pages"} first.`
        : data.pageStart !== undefined && data.pageEnd !== undefined
          ? ` Queued ${data.pageStart}–${data.pageEnd} for digitizing.`
          : "";
    setMessage({
      text: saved
        ? `Saved ${saved}.${specials} Opening book…`
        : "Book uploaded. Opening…",
      tone: "info",
    });
    await loadBooks();
    if (data.bookId) {
      window.location.href = `/admin/library/${data.bookId}`;
    }
  };

  const saveBook = async (bookId: string, draft: BookFormDraft): Promise<void> => {
    setBusy(true);
    setMessage(null);
    let response: Response;
    try {
      response = await fetch(`/api/admin/books/${bookId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: draft.title,
          authors: draft.authors,
          language: draft.language,
          categoryId: draft.categoryId,
          subcategoryId: draft.subcategoryId,
          newSubcategory: draft.newSubcategory,
          schoolTextbook: draft.schoolTextbook,
          grade: draft.grade,
          publishedYear: draft.publishedYear,
        }),
        signal: AbortSignal.timeout(20_000),
      });
    } catch (caught) {
      setBusy(false);
      setMessage({
        text: isTimeout(caught)
          ? "Saving took too long. Try again."
          : NETWORK_MESSAGE,
        tone: "error",
      });
      return;
    }
    const data = (await readJson<{
      book?: LibraryBook;
      error?: string;
    }>(response)) ?? {};

    setBusy(false);
    if (!response.ok) {
      setMessage({
        text: data.error ?? failureText(response.status, "Could not save the book"),
        tone: "error",
      });
      return;
    }

    focusAfter.current = editButtonId(bookId);
    setEditingId(null);
    setSaved(data.book?.title ?? draft.title.trim());
    await loadBooks();
  };

  const onSubmit = (draft: BookFormDraft): void => {
    if (editing) {
      void saveBook(editing.id, draft);
      return;
    }
    void uploadBook(draft);
  };

  const requestDelete = (book: LibraryBook, focusId: string): void => {
    deleteFocus.current = focusId;
    setDeleteError(null);
    setPendingDelete(book);
  };

  const cancelDelete = (): void => {
    if (deletingId) return;
    if (pendingDelete) focusAfter.current = deleteButtonId(pendingDelete.id);
    setDeleteError(null);
    setPendingDelete(null);
  };

  const deleteBook = async (book: LibraryBook): Promise<void> => {
    if (deleteLock.current) return;
    deleteLock.current = true;
    setDeletingId(book.id);
    setDeleteError(null);
    setMessage(null);
    setSaved(null);
    try {
      let response: Response;
      try {
        response = await fetch(`/api/admin/books/${book.id}`, {
          method: "DELETE",
          signal: AbortSignal.timeout(20_000),
        });
      } catch (caught) {
        setDeletingId(null);
        setDeleteError(
          isTimeout(caught)
            ? "Deleting took too long. Try again."
            : NETWORK_MESSAGE,
        );
        return;
      }
      const data = (await readJson<{
        error?: string;
        title?: string;
      }>(response)) ?? {};
      setDeletingId(null);
      if (!response.ok) {
        setDeleteError(
          data.error ?? failureText(response.status, "Could not delete the book"),
        );
        return;
      }
      focusAfter.current = deleteFocus.current;
      setBooks((current) => current.filter((item) => item.id !== book.id));
      if (editingId === book.id) {
        setEditingId(null);
      }
      forgetBookDetail(book.id);
      setPendingDelete(null);
      setMessage({
        text: `Deleted ${data.title ?? book.title}`,
        tone: "info",
      });
      await loadBooks();
    } finally {
      deleteLock.current = false;
    }
  };

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-11">
      {/* The book list leads. Upload and edit share the side column, and drop below the list under lg. */}
        <section aria-labelledby="library-heading" aria-busy={loading}>
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2
                id="library-heading"
                tabIndex={-1}
                className="text-2xl font-bold tracking-tight"
              >
                Library
              </h2>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Kyrgyz and Russian books
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Refresh"
              title="Refresh"
              aria-busy={loading}
              disabled={loading}
              onClick={() => void loadBooks()}
            >
              <RefreshIcon />
            </Button>
          </div>

          {saved ? (
            <Notice tone="info" className="mt-4">
              Saved {saved}
            </Notice>
          ) : null}

          {loading && books.length === 0 ? (
            <LibraryLoadState className="mt-6" loadingLabel="Loading the library…" />
          ) : loadError && books.length === 0 ? (
            <LibraryLoadError error={loadError} />
          ) : books.length === 0 ? (
            <p className="mt-6 border-t border-[var(--border-hairline)] pt-6 text-[var(--text-secondary)]">
              No books yet. Upload a PDF to start ingestion.
            </p>
          ) : (
            <LibraryBookList
              books={books}
              categories={categories}
              editingId={editingId}
              actionsLocked={busy || deletingId !== null}
              deletingId={deletingId}
              loadError={loadError}
              onEdit={openEdit}
              onDelete={requestDelete}
            />
          )}
        </section>

        {/* Side column: the book form, then the setting that decides how uploads are read. */}
        <div className="grid gap-6">
          <BookForm
            key={`${formEpoch}:${editing?.id ?? "upload"}`}
            mode={editing ? "edit" : "upload"}
            categories={categories}
            initial={editing ? bookFormInitial(editing) : EMPTY_BOOK_FORM}
            busy={busy}
            message={message}
            onSubmit={onSubmit}
            onCancel={editing ? cancelEdit : undefined}
          />
          <ExtractionModelCard initial={model} />
        </div>
      {pendingDelete ? (
        <DeleteBookDialog
          book={pendingDelete}
          deleting={deletingId === pendingDelete.id}
          error={deleteError}
          onCancel={cancelDelete}
          onConfirm={() => void deleteBook(pendingDelete)}
        />
      ) : null}
    </div>
  );
};

const LibraryPage = (): ReactElement => (
  <AdminGate withCatalog>
    {(session) => (
      <LibraryShelf catalog={session.catalog} model={session.model} />
    )}
  </AdminGate>
);

export default LibraryPage;
