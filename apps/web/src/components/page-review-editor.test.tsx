// @vitest-environment jsdom

import type { PageExtractedJson } from "@oku/shared-types";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import "@testing-library/jest-dom/vitest";

import { PageReviewEditor } from "./page-review-editor";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const pageJson = (markdown: string): PageExtractedJson => ({
  pageNumber: 4,
  printedPage: "2",
  continuesFromPrevious: false,
  blocks: [{ id: "block-1", type: "markdown", markdown }],
  warnings: [],
  model: "manual",
  extractedAt: "2026-11-29T00:00:00.000Z",
});

const renderEditor = (markdown: string): void => {
  render(
    <>
      <PageReviewEditor
        bookId="book-1"
        pageNumber={4}
        rawImageUrl={null}
        initialJson={pageJson(markdown)}
        previousHref={null}
        nextHref={null}
        retrying={false}
        activity={null}
        onRetry={() => undefined}
        onSaved={() => undefined}
      />
      {/* The leave guard listens for a native anchor, which is the click this exercises. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/admin/library">Library</a>
    </>,
  );
};

/**
 * Whether the editor cancelled the click. A later capture listener records that
 * and then stops the browser follow, so jsdom does not navigate.
 */
const clickLibrary = (): boolean => {
  const link = screen.getByRole("link", { name: "Library" });
  let cancelled = false;
  const stopNavigation = (event: Event): void => {
    cancelled = event.defaultPrevented;
    event.preventDefault();
  };
  document.addEventListener("click", stopNavigation, true);
  link.dispatchEvent(
    new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }),
  );
  document.removeEventListener("click", stopNavigation, true);
  return cancelled;
};

describe("PageReviewEditor", () => {
  it("removes an empty text block without asking for confirmation", async () => {
    const user = userEvent.setup();
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    renderEditor("");
    await user.click(screen.getByRole("button", { name: "Remove text" }));
    expect(confirm).not.toHaveBeenCalled();
    expect(screen.queryByRole("textbox", { name: "Text (Markdown)" })).toBeNull();
    expect(
      screen.getByText("Nothing on this page yet. Add text below."),
    ).toBeInTheDocument();
  });

  it("asks before removing a non-empty block and leaves it when cancelled", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "confirm").mockReturnValue(false);
    renderEditor("Hello");
    await user.click(screen.getByRole("button", { name: "Remove text" }));
    expect(window.confirm).toHaveBeenCalledWith("Remove this text block?");
    expect(screen.getByRole("textbox", { name: "Text (Markdown)" })).toHaveValue(
      "Hello",
    );
  });

  it("removes a non-empty block when the confirmation is accepted", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    renderEditor("Hello");
    await user.click(screen.getByRole("button", { name: "Remove text" }));
    expect(screen.queryByRole("textbox", { name: "Text (Markdown)" })).toBeNull();
  });

  it("cancels an in-app link click while the page is dirty when confirm returns false", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "confirm").mockReturnValue(false);
    renderEditor("Hello");
    await user.type(
      screen.getByRole("textbox", { name: "Text (Markdown)" }),
      "!",
    );
    expect(clickLibrary()).toBe(true);
    expect(window.confirm).toHaveBeenCalledWith(
      "Leave this page? Unsaved edits will be lost.",
    );
  });

  it("lets an in-app link click proceed when confirm returns true", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    renderEditor("Hello");
    await user.type(
      screen.getByRole("textbox", { name: "Text (Markdown)" }),
      "!",
    );
    expect(clickLibrary()).toBe(false);
  });
});
