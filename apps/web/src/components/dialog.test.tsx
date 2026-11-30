// @vitest-environment jsdom

import { Dialog } from "@oku/ui/dialog";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import "@testing-library/jest-dom/vitest";

afterEach(() => {
  cleanup();
});

const renderDialog = (busy: boolean, onClose: () => void): void => {
  render(
    <Dialog
      titleId="discard-title"
      title="Discard this page"
      maxWidth="lg"
      busy={busy}
      onClose={onClose}
    >
      <p>Unsaved edits</p>
    </Dialog>,
  );
};

describe("Dialog", () => {
  it("uses the title as its accessible name", () => {
    renderDialog(false, vi.fn());
    expect(
      screen.getByRole("dialog", { name: "Discard this page" }),
    ).toBeInTheDocument();
  });

  it("calls onClose when Escape is pressed and the dialog is idle", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderDialog(false, onClose);
    const dialog = screen.getByRole("dialog", { name: "Discard this page" });
    dialog.focus();
    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  it("does not call onClose when Escape is pressed while busy, and stays open", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderDialog(true, onClose);
    const dialog = screen.getByRole("dialog", { name: "Discard this page" });
    dialog.focus();
    await user.keyboard("{Escape}");
    await new Promise((resolve) => {
      window.setTimeout(resolve, 0);
    });
    expect(onClose).not.toHaveBeenCalled();
    expect(dialog).toBeInTheDocument();
  });

  it("does not call onClose for a pointer event outside the dialog while busy", async () => {
    const onClose = vi.fn();
    renderDialog(true, onClose);
    fireEvent.pointerDown(document.body, { button: 0, pointerType: "mouse" });
    await new Promise((resolve) => {
      window.setTimeout(resolve, 0);
    });
    expect(onClose).not.toHaveBeenCalled();
    expect(
      screen.getByRole("dialog", { name: "Discard this page" }),
    ).toBeInTheDocument();
  });
});
