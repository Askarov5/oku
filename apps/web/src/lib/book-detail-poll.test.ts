import type { IngestionJob } from "@oku/db";
import { describe, expect, it } from "vitest";
import type { BookDetail } from "./book-detail";
import { applyStatusPoll } from "./book-detail-poll";
import type { BookStatusPoll } from "./book-detail-poll";

const job = (over: Partial<IngestionJob> = {}): IngestionJob =>
  ({
    id: "job",
    bookId: "book",
    status: "running",
    pageStart: 1,
    pageEnd: 2,
    completedPages: 0,
    failedPages: 0,
    totalPages: 2,
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    ...over,
  }) as IngestionJob;

const detail = (): BookDetail =>
  ({
    book: {
      title: "Atlas",
      status: "draft",
      bodyConversionQueued: true,
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
    pages: [
      {
        id: "page",
        bookId: "book",
        pageNumber: 1,
        pageRole: "body",
        rawImageUrl: null,
        status: "pending",
        errorMessage: null,
        stage: "queued",
        updatedAt: "2026-01-01T00:00:00.000Z",
        extractedJson: { keep: true },
      },
    ],
    jobs: [job()],
    outline: {
      contents: null,
      printed: [],
      unitOfPage: [],
      pageRoles: [],
      units: [{ orderIndex: 0, header: { title: "Unit" } }],
    },
  }) as unknown as BookDetail;

const pollFrom = (current: BookDetail, over: Partial<BookStatusPoll> = {}): BookStatusPoll => ({
  book: current.book,
  pages: current.pages.map((page) => ({
    id: page.id,
    bookId: page.bookId,
    pageNumber: page.pageNumber,
    pageRole: page.pageRole,
    status: page.status,
    errorMessage: page.errorMessage,
    stage: page.stage,
    updatedAt: page.updatedAt,
  })),
  jobs: current.jobs,
  ...over,
});

describe("applyStatusPoll", () => {
  it("keeps text and outline when only the stage or a job tick changes", () => {
    const current = detail();
    const poll = pollFrom(current);
    const page = poll.pages[0];
    if (!page) throw new Error("missing page");
    poll.pages[0] = { ...page, stage: "extracting" };
    poll.jobs = [job({ completedPages: 1 })];

    const decision = applyStatusPoll(current, poll);

    expect(decision.reload).toBe(false);
    expect(decision.detail.pages[0]?.extractedJson).toEqual({ keep: true });
    expect(decision.detail.pages[0]?.stage).toBe("extracting");
    expect(decision.detail.outline).toBe(current.outline);
    expect(decision.detail.jobs[0]?.completedPages).toBe(1);
  });

  it("asks for a full fetch when a page status, role, page set, or book row changes", () => {
    const current = detail();

    const status = pollFrom(current);
    const statusPage = status.pages[0];
    if (!statusPage) throw new Error("missing page");
    status.pages[0] = { ...statusPage, status: "extracted" };
    expect(applyStatusPoll(current, status).reload).toBe(true);

    const role = pollFrom(current);
    const rolePage = role.pages[0];
    if (!rolePage) throw new Error("missing page");
    role.pages[0] = { ...rolePage, pageRole: "cover" };
    expect(applyStatusPoll(current, role).reload).toBe(true);

    const set = pollFrom(current);
    set.pages = [];
    expect(applyStatusPoll(current, set).reload).toBe(true);

    const book = pollFrom(current, {
      book: { ...current.book, status: "published" },
    });
    expect(applyStatusPoll(current, book).reload).toBe(true);
  });
});
