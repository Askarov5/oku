"use client";

import { LabeledField, fieldClass } from "@oku/ui";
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

  return (
    <>
      <LabeledField label="Category">
        <select
          className={controlClass}
          value={value.categoryId}
          required={required}
          onChange={(event) => chooseCategory(event.target.value)}
        >
          {required ? null : <option value="">{emptyLabel}</option>}
          {categories.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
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
          <select
            className={controlClass}
            value={value.subcategoryId}
            required={required}
            onChange={(event) =>
              onChange({ categoryId: value.categoryId, subcategoryId: event.target.value })
            }
          >
            <option value="">{required ? "Choose a division" : emptyLabel}</option>
            {divisions.map((division) => (
              <option key={division.id} value={division.id}>
                {division.name}
              </option>
            ))}
            {allowNewSubcategory ? <option value="new">Add a division…</option> : null}
          </select>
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
