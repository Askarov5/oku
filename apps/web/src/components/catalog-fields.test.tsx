// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { useState } from "react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import type { Category } from "@/lib/catalog";
import { CatalogFields, type CatalogFieldsValue } from "./catalog-fields";

import "@testing-library/jest-dom/vitest";

const categories: Category[] = [
  {
    id: "physics",
    name: "Physics",
    subcategories: [{ id: "mechanics", name: "Mechanics" }],
  },
  {
    id: "biology",
    name: "Biology",
    subcategories: [{ id: "botany", name: "Botany" }],
  },
];

beforeAll(() => {
  HTMLElement.prototype.hasPointerCapture = () => false;
  HTMLElement.prototype.setPointerCapture = () => undefined;
  HTMLElement.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

afterEach(() => {
  cleanup();
});

const Harness = ({
  required = false,
  emptyLabel,
  allowNewSubcategory = false,
}: {
  required?: boolean;
  emptyLabel?: string;
  allowNewSubcategory?: boolean;
}): ReactElement => {
  const [value, setValue] = useState<CatalogFieldsValue>({
    categoryId: "physics",
    subcategoryId: "mechanics",
  });
  const [created, setCreated] = useState("");
  return (
    <CatalogFields
      categories={categories}
      value={value}
      onChange={setValue}
      required={required}
      emptyLabel={emptyLabel}
      allowNewSubcategory={allowNewSubcategory}
      newSubcategory={created}
      onNewSubcategory={setCreated}
    />
  );
};

describe("CatalogFields", () => {
  it("clears the subcategory when the category changes", async () => {
    const user = userEvent.setup();
    render(<Harness required />);
    expect(screen.getByRole("combobox", { name: "Subcategory" })).toHaveTextContent(
      "Mechanics",
    );
    await user.click(screen.getByRole("combobox", { name: "Category" }));
    await user.click(screen.getByRole("option", { name: "Biology" }));
    expect(screen.getByRole("combobox", { name: "Subcategory" })).toHaveTextContent(
      "Choose a division",
    );
  });

  it("omits the empty category option when the subject is required", async () => {
    const user = userEvent.setup();
    render(<Harness required emptyLabel="All" />);
    await user.click(screen.getByRole("combobox", { name: "Category" }));
    expect(screen.queryByRole("option", { name: "All" })).not.toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Physics" })).toBeInTheDocument();
  });

  it("offers a new division only when that is allowed", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Harness />);
    await user.click(screen.getByRole("combobox", { name: "Subcategory" }));
    expect(screen.queryByRole("option", { name: "Add a division…" })).not.toBeInTheDocument();
    await user.keyboard("{Escape}");
    rerender(<Harness allowNewSubcategory />);
    await user.click(screen.getByRole("combobox", { name: "Subcategory" }));
    expect(screen.getByRole("option", { name: "Add a division…" })).toBeInTheDocument();
  });
});
