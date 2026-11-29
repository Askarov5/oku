// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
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
    expect(screen.getByRole("combobox", { name: "Subcategory" })).toHaveValue("mechanics");
    await user.selectOptions(screen.getByRole("combobox", { name: "Category" }), "biology");
    expect(screen.getByRole("combobox", { name: "Subcategory" })).toHaveValue("");
  });

  it("omits the empty category option when the subject is required", () => {
    render(<Harness required emptyLabel="All" />);
    const category = screen.getByRole("combobox", { name: "Category" });
    expect(within(category).queryByRole("option", { name: "All" })).not.toBeInTheDocument();
    expect(within(category).getByRole("option", { name: "Physics" })).toBeInTheDocument();
  });

  it("offers a new division only when that is allowed", () => {
    const { rerender } = render(<Harness />);
    expect(screen.queryByRole("option", { name: "Add a division…" })).not.toBeInTheDocument();
    rerender(<Harness allowNewSubcategory />);
    expect(screen.getByRole("option", { name: "Add a division…" })).toBeInTheDocument();
  });
});
