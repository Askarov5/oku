"use client";

import type { IngestionJob } from "@oku/db";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { applyStatusPoll } from "./book-detail-poll";
import type { BookStatusPoll } from "./book-detail-poll";
import type { BookDetail } from "./book-detail";

export type { BookDetail, BookPageSummary } from "./book-detail";

export interface BookDetailState {
  data: BookDetail | null;
  failed: boolean;
}

export interface UseBookDetailOptions {
  /** Keep the book fresh on an interval while this consumer is mounted. */
  poll?: boolean;
}

export interface UseBookDetailResult extends BookDetailState {
  refresh: () => Promise<void>;
}

interface Entry {
  state: BookDetailState;
  listeners: Set<() => void>;
  pollers: number;
  timer: number | null;
  fetchedAt: number;
  inflightFull: Promise<void> | null;
  inflightSummary: Promise<void> | null;
  /** Bumped on a forced refresh so an older poll cannot overwrite newer data. */
  generation: number;
}

const stamp = (value: Date | string | null | undefined): string => {
  if (value instanceof Date) {
    return value.toISOString();
  }
  return value ?? "";
};

/** True when a poll would not change navigation, status, or special-page text. */
const sameBookDetail = (current: BookDetail, next: BookDetail): boolean => {
  if (
    stamp(current.book.updatedAt) !== stamp(next.book.updatedAt) ||
    current.book.status !== next.book.status ||
    current.book.bodyConversionQueued !== next.book.bodyConversionQueued ||
    current.book.title !== next.book.title
  ) {
    return false;
  }
  if (current.pages.length !== next.pages.length) {
    return false;
  }
  for (let index = 0; index < current.pages.length; index += 1) {
    const left = current.pages[index];
    const right = next.pages[index];
    if (
      !left ||
      !right ||
      left.pageNumber !== right.pageNumber ||
      left.status !== right.status ||
      left.stage !== right.stage ||
      left.pageRole !== right.pageRole ||
      left.updatedAt !== right.updatedAt
    ) {
      return false;
    }
  }
  if (current.jobs.length !== next.jobs.length) {
    return false;
  }
  for (let index = 0; index < current.jobs.length; index += 1) {
    const left: IngestionJob | undefined = current.jobs[index];
    const right: IngestionJob | undefined = next.jobs[index];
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
  if (current.outline.units.length !== next.outline.units.length) {
    return false;
  }
  for (let index = 0; index < current.outline.units.length; index += 1) {
    const left = current.outline.units[index];
    const right = next.outline.units[index];
    if (
      !left ||
      !right ||
      left.orderIndex !== right.orderIndex ||
      left.header.title !== right.header.title ||
      left.header.pageStart !== right.header.pageStart ||
      left.header.pageEnd !== right.header.pageEnd ||
      left.header.kind !== right.header.kind
    ) {
      return false;
    }
  }
  return true;
};

const POLL_MS = 4000;
const STALE_MS = 2000;
const EMPTY: BookDetailState = { data: null, failed: false };

/*
 * One entry per book, shared by every consumer on the page, so the rail and
 * the book screen read the same copy and only one request is ever in flight.
 */
const entries = new Map<string, Entry>();

/** Drops a book's cached detail after it is deleted from the library. */
export const forgetBookDetail = (bookId: string): void => {
  const entry = entries.get(bookId);
  if (!entry) {
    return;
  }
  if (entry.timer) {
    clearInterval(entry.timer);
  }
  entries.delete(bookId);
};

const entryFor = (bookId: string): Entry => {
  const existing = entries.get(bookId);
  if (existing) {
    return existing;
  }
  const created: Entry = {
    state: EMPTY,
    listeners: new Set(),
    pollers: 0,
    timer: null,
    fetchedAt: 0,
    inflightFull: null,
    inflightSummary: null,
    generation: 0,
  };
  entries.set(bookId, created);
  return created;
};

type FetchMode = "full" | "summary";

const fetchBook = (
  bookId: string,
  mode: FetchMode,
  force = false,
): Promise<void> => {
  const entry = entryFor(bookId);
  if (mode === "summary" && !entry.state.data) {
    return fetchBook(bookId, "full", force);
  }
  if (mode === "full") {
    if (entry.inflightFull && !force) {
      return entry.inflightFull;
    }
  } else if (entry.inflightFull) {
    return entry.inflightFull;
  } else if (entry.inflightSummary && !force) {
    return entry.inflightSummary;
  }

  const generation = force && mode === "full" ? entry.generation + 1 : entry.generation;
  if (force && mode === "full") {
    entry.generation = generation;
  }
  const handle: { request: Promise<void> | null } = { request: null };
  let reload = false;
  handle.request = (async (): Promise<void> => {
    const previous = entry.state;
    try {
      const response = await fetch(
        mode === "summary"
          ? `/api/admin/books/${bookId}?includeText=0`
          : `/api/admin/books/${bookId}`,
      );
      if (entry.generation !== generation) {
        return;
      }
      if (!response.ok) {
        entry.state = { data: entry.state.data, failed: true };
      } else if (mode === "summary") {
        const poll = (await response.json()) as BookStatusPoll;
        const current = entry.state.data;
        if (entry.generation !== generation || !current) {
          return;
        }
        const decision = applyStatusPoll(current, poll);
        reload = decision.reload;
        if (decision.detail !== current) {
          entry.state = { data: decision.detail, failed: false };
        } else if (previous.failed) {
          entry.state = { data: current, failed: false };
        }
      } else {
        const next = (await response.json()) as BookDetail;
        const current = entry.state.data;
        // A forced read follows a status change or an explicit refresh. The
        // summary patch already copied the fields sameBookDetail compares, so
        // skipping here would keep the old outline and page text.
        if (!force && current && sameBookDetail(current, next)) {
          if (previous.failed) {
            entry.state = { data: current, failed: false };
          }
        } else {
          entry.state = { data: next, failed: false };
        }
      }
    } catch {
      if (entry.generation !== generation) {
        return;
      }
      entry.state = { data: entry.state.data, failed: true };
    } finally {
      if (mode === "full" && entry.inflightFull === handle.request) {
        entry.fetchedAt = Date.now();
        entry.inflightFull = null;
      }
      if (mode === "summary" && entry.inflightSummary === handle.request) {
        entry.inflightSummary = null;
      }
      const changed =
        entry.state.data !== previous.data || entry.state.failed !== previous.failed;
      if (entry.generation === generation && changed) {
        entry.listeners.forEach((listener) => listener());
      }
      if (reload && entry.generation === generation) {
        void fetchBook(bookId, "full", true);
      }
    }
  })();

  if (mode === "full") {
    entry.inflightFull = handle.request;
  } else {
    entry.inflightSummary = handle.request;
  }
  return handle.request;
};

export const useBookDetail = (
  bookId: string | null,
  { poll = false }: UseBookDetailOptions = {},
): UseBookDetailResult => {
  const subscribe = useCallback(
    (listener: () => void): (() => void) => {
      if (!bookId) {
        return () => undefined;
      }
      const entry = entryFor(bookId);
      entry.listeners.add(listener);
      return () => {
        entry.listeners.delete(listener);
      };
    },
    [bookId],
  );

  const getSnapshot = useCallback(
    (): BookDetailState => (bookId ? entryFor(bookId).state : EMPTY),
    [bookId],
  );

  const state = useSyncExternalStore(
    subscribe,
    getSnapshot,
    (): BookDetailState => EMPTY,
  );

  useEffect(() => {
    if (!bookId) {
      return undefined;
    }
    const entry = entryFor(bookId);
    if (Date.now() - entry.fetchedAt > STALE_MS) {
      void fetchBook(bookId, "full");
    }
    if (!poll) {
      return undefined;
    }

    entry.pollers += 1;
    if (entry.timer === null) {
      entry.timer = window.setInterval(() => {
        void fetchBook(bookId, "summary");
      }, POLL_MS);
    }
    return () => {
      entry.pollers -= 1;
      if (entry.pollers === 0 && entry.timer !== null) {
        window.clearInterval(entry.timer);
        entry.timer = null;
      }
    };
  }, [bookId, poll]);

  const refresh = useCallback(
    (): Promise<void> => (bookId ? fetchBook(bookId, "full", true) : Promise.resolve()),
    [bookId],
  );

  return { ...state, refresh };
};
