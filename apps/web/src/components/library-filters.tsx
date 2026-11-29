"use client";

import { Button, Select, fieldClass } from "@oku/ui";
import type { ReactElement } from "react";
import { useId } from "react";
import { CatalogFields } from "@/components/catalog-fields";
import type { Category, LibraryShelfQuery, ShelfLanguage, ShelfStatus } from "@/lib/catalog";
import { bookStatusLabel, shelfQueryActive } from "@/lib/catalog";

interface LibraryFiltersProps {
  query: LibraryShelfQuery;
  categories: Category[];
  grades: number[];
  shown: number;
  total: number;
  onChange: (query: LibraryShelfQuery) => void;
  onClear: () => void;
}

const STATUS_OPTIONS: { value: ShelfStatus; label: string }[] = [
  { value: "all", label: "All" },
  { value: "draft", label: bookStatusLabel("draft") },
  { value: "review", label: bookStatusLabel("review") },
  { value: "published", label: bookStatusLabel("published") },
];

const LANGUAGE_OPTIONS: { value: ShelfLanguage; label: string }[] = [
  { value: "all", label: "All" },
  { value: "ky", label: "Kyrgyz" },
  { value: "ru", label: "Russian" },
];

const controlClass = `${fieldClass} mt-1`;

interface FilterFieldProps {
  id: string;
  label: string;
  children: ReactElement;
}

const FilterField = ({ id, label, children }: FilterFieldProps): ReactElement => (
  <div className="min-w-0 text-sm">
    <label htmlFor={id}>{label}</label>
    {children}
  </div>
);

const countLabel = (shown: number, total: number): string =>
  `${shown} of ${total} ${total === 1 ? "book" : "books"}`;

export const LibraryFilters = ({
  query,
  categories,
  grades,
  shown,
  total,
  onChange,
  onClear,
}: LibraryFiltersProps): ReactElement => {
  const searchId = useId();
  const languageId = useId();
  const statusId = useId();
  const gradeId = useId();
  const active = shelfQueryActive(query);
  const category = categories.find((item) => item.id === query.categoryId) ?? null;
  const divisions = category?.subcategories ?? [];

  return (
    <fieldset className="mt-5 min-w-0 border-0 p-0">
      <legend className="sr-only">Filter the shelf</legend>
      <FilterField id={searchId} label="Search">
        <input
          id={searchId}
          type="search"
          value={query.text}
          placeholder="Title, author, or subject"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
          className={controlClass}
          onChange={(event) => onChange({ ...query, text: event.target.value })}
        />
      </FilterField>
      <div
        className={`mt-3 grid grid-cols-2 gap-3 ${
          divisions.length > 0 ? "sm:grid-cols-3" : "sm:grid-cols-4"
        }`}
      >
        <FilterField id={languageId} label="Language">
          <Select
            id={languageId}
            className="mt-1"
            value={query.language}
            options={LANGUAGE_OPTIONS}
            onChange={(language) =>
              onChange({
                ...query,
                language: language as ShelfLanguage,
              })
            }
          />
        </FilterField>
        <FilterField id={statusId} label="Status">
          <Select
            id={statusId}
            className="mt-1"
            value={query.status}
            options={STATUS_OPTIONS}
            onChange={(status) =>
              onChange({
                ...query,
                status: status as ShelfStatus,
              })
            }
          />
        </FilterField>
        <CatalogFields
          categories={categories}
          value={{ categoryId: query.categoryId, subcategoryId: query.subcategoryId }}
          emptyLabel="All"
          onChange={(next) => onChange({ ...query, ...next })}
        />
        {grades.length > 0 ? (
          <FilterField id={gradeId} label="Grade">
            <Select
              id={gradeId}
              className="mt-1"
              value={query.grade === null ? "" : String(query.grade)}
              options={[
                { value: "", label: "All" },
                ...grades.map((grade) => ({
                  value: String(grade),
                  label: String(grade),
                })),
              ]}
              onChange={(next) =>
                onChange({
                  ...query,
                  grade: next === "" ? null : Number(next),
                })
              }
            />
          </FilterField>
        ) : null}
      </div>
      {active ? (
        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="text-sm text-[var(--text-secondary)]">{countLabel(shown, total)}</p>
          <Button type="button" variant="ghost" size="sm" onClick={onClear}>
            Clear
          </Button>
        </div>
      ) : null}
    </fieldset>
  );
};
