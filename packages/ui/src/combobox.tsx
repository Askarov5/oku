"use client";

import * as PopoverPrimitive from "@radix-ui/react-popover";
import { useId, useState, type KeyboardEvent, type ReactElement } from "react";
import { fieldClass } from "./field";
import { ChevronDownIcon } from "./icons";

export interface ComboboxOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface ComboboxGroup {
  label: string;
  options: ComboboxOption[];
}

export interface ComboboxProps {
  id?: string;
  /** Posted as the selected value, including "". */
  name?: string;
  value: string;
  options?: ComboboxOption[];
  groups?: ComboboxGroup[];
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  required?: boolean;
  className?: string;
  "aria-describedby"?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean;
  onChange: (value: string) => void;
}

interface ComboboxGroupRow {
  type: "group";
  label: string;
}

interface ComboboxOptionRow {
  type: "option";
  option: ComboboxOption;
  index: number;
}

type ComboboxRow = ComboboxGroupRow | ComboboxOptionRow;

const matchesQuery = (option: ComboboxOption, query: string): boolean => {
  const needle = query.trim().toLowerCase();
  if (needle === "") return true;
  return option.label.toLowerCase().includes(needle);
};

const visibleGroups = (
  groups: ComboboxGroup[],
  query: string,
): ComboboxGroup[] =>
  groups.flatMap((group) => {
    const options = group.options.filter((option) => matchesQuery(option, query));
    return options.length === 0 ? [] : [{ label: group.label, options }];
  });

const visibleOptions = (
  options: ComboboxOption[],
  groups: ComboboxGroup[] | undefined,
  query: string,
): ComboboxOption[] => {
  if (groups !== undefined && groups.length > 0) {
    return visibleGroups(groups, query).flatMap((group) => group.options);
  }
  return options.filter((option) => matchesQuery(option, query));
};

const rowsFor = (
  options: ComboboxOption[],
  groups: ComboboxGroup[] | undefined,
  query: string,
): ComboboxRow[] => {
  if (groups === undefined || groups.length === 0) {
    return visibleOptions(options, groups, query).map((option, index) => ({
      type: "option",
      option,
      index,
    }));
  }
  const rows: ComboboxRow[] = [];
  let index = 0;
  for (const group of visibleGroups(groups, query)) {
    rows.push({ type: "group", label: group.label });
    for (const option of group.options) {
      rows.push({ type: "option", option, index });
      index += 1;
    }
  }
  return rows;
};

const optionDomId = (listId: string, option: ComboboxOption): string =>
  `${listId}-${option.value === "" ? "empty" : option.value}`;

/** Searchable list. The popover stays non-modal, so the page scrollbar does not move. */
export const Combobox = ({
  id,
  name,
  value,
  options = [],
  groups,
  placeholder,
  disabled = false,
  invalid = false,
  required = false,
  className = "",
  "aria-describedby": ariaDescribedBy,
  "aria-label": ariaLabel,
  "aria-invalid": ariaInvalid,
  onChange,
}: ComboboxProps): ReactElement => {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const selected = options
    .concat((groups ?? []).flatMap((group) => group.options))
    .find((option) => option.value === value);
  const visible = visibleOptions(options, groups, open ? query : "");
  const rows = rowsFor(options, groups, open ? query : "");
  const activeOption = visible[active];

  const close = (): void => {
    setOpen(false);
    setQuery("");
  };

  const choose = (option: ComboboxOption): void => {
    if (option.disabled) return;
    onChange(option.value);
    close();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        setActive(0);
        return;
      }
      if (visible.length === 0) return;
      const delta = event.key === "ArrowDown" ? 1 : -1;
      const next = (active + delta + visible.length) % visible.length;
      setActive(next);
      const option = visible[next];
      if (option) {
        document.getElementById(optionDomId(listId, option))?.scrollIntoView({
          block: "nearest",
        });
      }
      return;
    }
    if (event.key === "Enter" && open && activeOption && !activeOption.disabled) {
      event.preventDefault();
      choose(activeOption);
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      close();
    }
  };

  return (
    <PopoverPrimitive.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      {name ? <input type="hidden" name={name} value={value} /> : null}
      <PopoverPrimitive.Anchor asChild>
        <div className="relative">
          <input
            id={id}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={open}
            aria-controls={listId}
            aria-activedescendant={
              open && activeOption ? optionDomId(listId, activeOption) : undefined
            }
            aria-describedby={ariaDescribedBy}
            aria-label={ariaLabel}
            aria-invalid={ariaInvalid || invalid || undefined}
            disabled={disabled}
            placeholder={open ? (selected?.label ?? placeholder) : placeholder}
            value={open ? query : (selected?.label ?? "")}
            className={[
              fieldClass,
              "pr-10 aria-invalid:border-[var(--accent-primary)]",
              className,
            ]
              .filter(Boolean)
              .join(" ")}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
              setOpen(true);
            }}
            onFocus={() => {
              setQuery("");
              setActive(0);
              setOpen(true);
            }}
            onKeyDown={onKeyDown}
            ref={(node) => {
              node?.setCustomValidity(
                required && value === "" ? "Please fill out this field." : "",
              );
            }}
          />
          <button
            type="button"
            tabIndex={-1}
            aria-label="Show choices"
            disabled={disabled}
            className="absolute inset-y-0 right-0 flex items-center px-2 text-[var(--text-secondary)]"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              setQuery("");
              setActive(0);
              setOpen((current) => !current);
            }}
          >
            <ChevronDownIcon />
          </button>
        </div>
      </PopoverPrimitive.Anchor>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          sideOffset={4}
          align="start"
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          className="z-[60] max-h-80 w-[var(--radix-popper-anchor-width)] overflow-y-auto rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1 text-[var(--text-primary)] shadow-md outline-none"
        >
          <ul id={listId} role="listbox" className="outline-none">
            {visible.length === 0 ? (
              <li className="px-3 py-2 text-sm text-[var(--text-secondary)]">
                No matches
              </li>
            ) : (
              rows.map((row) =>
                row.type === "group" ? (
                  <li
                    key={`group-${row.label}`}
                    className="px-3 pb-1 pt-2 font-[family-name:var(--font-mono)] text-xs text-[var(--text-secondary)]"
                  >
                    {row.label}
                  </li>
                ) : (
                  <li
                    key={optionDomId(listId, row.option)}
                    id={optionDomId(listId, row.option)}
                    role="option"
                    aria-selected={row.option.value === value}
                    aria-disabled={row.option.disabled || undefined}
                    className={[
                      "flex min-h-11 cursor-pointer items-center rounded-[var(--rounded-xs)] px-3 py-2 text-left text-sm outline-none",
                      row.option.disabled
                        ? "cursor-not-allowed opacity-50"
                        : "",
                      row.index === active ? "bg-[var(--bg-hover)]" : "",
                      row.option.value === value ? "font-semibold" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    onMouseEnter={() => setActive(row.index)}
                    onMouseDown={(event) => {
                      event.preventDefault();
                      choose(row.option);
                    }}
                  >
                    {row.option.label}
                  </li>
                ),
              )
            )}
          </ul>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
};
