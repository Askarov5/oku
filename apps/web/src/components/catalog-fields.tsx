"use client";

import { LabeledField, Select, fieldClass, type SelectOption } from "@oku/ui";
import type { ReactElement } from "react";
import type { Category } from "@/lib/catalog";

export interface CatalogFieldsValue {
  categoryId: string;
  subcategoryId: string;
}

export interface CatalogFieldsProps {
  categories: Category[];
  value: CatalogFieldsValue;
  onChange: (value: CatalogFieldsValue) => void;
  required?: boolean;
  emptyLabel?: string;
  allowNewSubcategory?: boolean;
  newSubcategory?: string;
  onNewSubcategory?: (name: string) => void;
}

const controlClass = `${fieldClass} mt-1`;

/** Category and subcategory from the shared catalog. Changing category clears the subcategory. */
export const CatalogFields = ({
  categories,
  value,
  onChange,
  required = false,
  emptyLabel = "None",
  allowNewSubcategory = false,
  newSubcategory = "",
  onNewSubcategory,
}: CatalogFieldsProps): ReactElement => {
  const category = categories.find((item) => item.id === value.categoryId) ?? null;
  const divisions = category?.subcategories ?? [];
  const showSubcategory = allowNewSubcategory || divisions.length > 0;

  const chooseCategory = (categoryId: string): void => {
    onChange({ categoryId, subcategoryId: "" });
    onNewSubcategory?.("");
  };

  const categoryOptions: SelectOption[] = [
    ...(required ? [] : [{ value: "", label: emptyLabel }]),
    ...categories.map((item) => ({ value: item.id, label: item.name })),
  ];
  const subcategoryOptions: SelectOption[] = [
    { value: "", label: required ? "Choose a division" : emptyLabel },
    ...divisions.map((division) => ({ value: division.id, label: division.name })),
    ...(allowNewSubcategory ? [{ value: "new", label: "Add a division…" }] : []),
  ];

  return (
    <>
      <LabeledField label="Category">
        <Select
          className="mt-1"
          value={value.categoryId}
          required={required}
          options={categoryOptions}
          onChange={chooseCategory}
        />
      </LabeledField>
      {showSubcategory ? (
        <LabeledField
          label="Subcategory"
          hint={
            allowNewSubcategory
              ? "The division inside that shelf. Add one if it is not listed."
              : undefined
          }
        >
          <Select
            className="mt-1"
            value={value.subcategoryId}
            required={required}
            options={subcategoryOptions}
            onChange={(subcategoryId) =>
              onChange({ categoryId: value.categoryId, subcategoryId })
            }
          />
        </LabeledField>
      ) : null}
      {allowNewSubcategory && value.subcategoryId === "new" ? (
        <LabeledField className="sm:col-span-2 lg:col-span-1" label="New division">
          <input
            className={controlClass}
            value={newSubcategory}
            required
            onChange={(event) => onNewSubcategory?.(event.target.value)}
          />
        </LabeledField>
      ) : null}
    </>
  );
};
