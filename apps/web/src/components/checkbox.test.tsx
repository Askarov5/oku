// @vitest-environment jsdom

import { Checkbox } from "@oku/ui";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import "@testing-library/jest-dom/vitest";

afterEach(() => {
  cleanup();
});

describe("Checkbox", () => {
  it("reports the next checked state", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Checkbox checked={false} label="School textbook" onChange={onChange} />,
    );
    await user.click(screen.getByRole("checkbox", { name: "School textbook" }));
    expect(onChange).toHaveBeenCalledWith(true);
  });
});
