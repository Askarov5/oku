// @vitest-environment jsdom

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@oku/ui/menu";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import "@testing-library/jest-dom/vitest";

afterEach(() => {
  cleanup();
});

describe("DropdownMenu", () => {
  it("leaves the page scroll unlocked while the menu is open", () => {
    render(
      <DropdownMenu open>
        <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem label="Edit" />
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    expect(document.body).not.toHaveAttribute("data-scroll-locked");
  });
});
