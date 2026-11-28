"use client";

import type { IngestionJob } from "@oku/db";
import { useCallback, useEffect, useSyncExternalStore } from "react";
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
  inflight: Promise<void> | null;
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
    inflight: null,
    generation: 0,
  };
  entries.set(bookId, created);
  return created;
};

const fetchBook = (bookId: string, force = false): Promise<void> => {
  const entry = entryFor(bookId);
  if (entry.inflight && !force) {
    return entry.inflight;
  }

  const generation = force ? entry.generation + 1 : entry.generation;
  if (force) {
    entry.generation = generation;
  }
  const handle: { request: Promise<void> | null } = { request: null };
  handle.request = (async (): Promise<void> => {
    const previous = entry.state;
    try {
      const response = await fetch(`/api/admin/books/${bookId}`);
      if (entry.generation !== generation) {
        return;
      }
      if (!response.ok) {
        entry.state = { data: entry.state.data, failed: true };
      } else {
        const next = (await response.json()) as BookDetail;
        const current = entry.state.data;
        if (current && sameBookDetail(current, next)) {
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
      if (entry.inflight === handle.request) {
        entry.fetchedAt = Date.now();
        entry.inflight = null;
      }
      const changed =
        entry.state.data !== previous.data || entry.state.failed !== previous.failed;
      if (entry.generation !== generation || !changed) {
        return;
      }
      entry.listeners.forEach((listener) => listener());
    }
  })();

  entry.inflight = handle.request;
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
      void fetchBook(bookId);
    }
    if (!poll) {
      return undefined;
    }

    entry.pollers += 1;
    if (entry.timer === null) {
      entry.timer = window.setInterval(() => {
        void fetchBook(bookId);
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
    (): Promise<void> => (bookId ? fetchBook(bookId, true) : Promise.resolve()),
    [bookId],
  );

  return { ...state, refresh };
};
