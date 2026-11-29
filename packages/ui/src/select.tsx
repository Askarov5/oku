"use client";

import * as SelectPrimitive from "@radix-ui/react-select";
import type { ReactElement } from "react";
import { fieldClass } from "./field";
import { ChevronDownIcon } from "./icons";

/** Radix rejects an empty item value. Callers still pass "" for "All" and "None". */
const EMPTY_VALUE = "__oku_empty__";

const toItemValue = (value: string): string => (value === "" ? EMPTY_VALUE : value);

const fromItemValue = (value: string): string =>
  value === EMPTY_VALUE ? "" : value;

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectGroup {
  label: string;
  options: SelectOption[];
}

export interface SelectProps {
  id?: string;
  /** Posted as the public value, including "" — never the internal empty sentinel. */
  name?: string;
  value: string;
  options?: SelectOption[];
  groups?: SelectGroup[];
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

interface SelectOptionListProps {
  options: SelectOption[];
}

const SelectOptionList = ({ options }: SelectOptionListProps): ReactElement => (
  <>
    {options.map((option) => (
      <SelectPrimitive.Item
        key={toItemValue(option.value)}
        value={toItemValue(option.value)}
        disabled={option.disabled}
        className="flex min-h-11 cursor-pointer items-center rounded-[var(--rounded-xs)] px-3 py-2 text-left text-sm outline-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50 data-[highlighted]:bg-[var(--bg-hover)] data-[state=checked]:font-semibold"
      >
        <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
      </SelectPrimitive.Item>
    ))}
  </>
);

interface SelectGroupListProps {
  groups: SelectGroup[];
}

const SelectGroupList = ({ groups }: SelectGroupListProps): ReactElement => (
  <>
    {groups.map((group) => (
      <SelectPrimitive.Group key={group.label}>
        <SelectPrimitive.Label className="px-3 pb-1 pt-2 font-[family-name:var(--font-mono)] text-xs text-[var(--text-secondary)]">
          {group.label}
        </SelectPrimitive.Label>
        <SelectOptionList options={group.options} />
      </SelectPrimitive.Group>
    ))}
  </>
);

/** Closed control matches fieldClass. The menu matches the dropdown surface. */
export const Select = ({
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
}: SelectProps): ReactElement => {
  const emptyOption = options.find((option) => option.value === "");
  /* A required empty choice must stay a blank native value so the form can block submit. */
  const emptyIsPlaceholder = required && value === "" && emptyOption !== undefined;
  const listedOptions = emptyIsPlaceholder
    ? options.filter((option) => option.value !== "")
    : options;
  const radixValue =
    value === "" && (emptyOption === undefined || emptyIsPlaceholder)
      ? ""
      : toItemValue(value);
  const resolvedPlaceholder =
    placeholder ?? (emptyIsPlaceholder ? emptyOption.label : undefined);
  return (
  <SelectPrimitive.Root
    value={radixValue}
    disabled={disabled}
    required={required}
    onValueChange={(next) => onChange(fromItemValue(next))}
  >
    {name ? <input type="hidden" name={name} value={value} /> : null}
    <SelectPrimitive.Trigger
      id={id}
      aria-describedby={ariaDescribedBy}
      aria-label={ariaLabel}
      aria-invalid={ariaInvalid || invalid || undefined}
      className={[
        fieldClass,
        "flex items-center justify-between gap-2 text-left aria-invalid:border-[var(--accent-primary)]",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
        <SelectPrimitive.Value placeholder={resolvedPlaceholder} />
      <SelectPrimitive.Icon>
        <ChevronDownIcon />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        position="popper"
        sideOffset={4}
        className="z-[60] max-h-80 w-[var(--radix-select-trigger-width)] overflow-y-auto rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1 text-[var(--text-primary)] shadow-md"
      >
        <SelectPrimitive.Viewport>
          {listedOptions.length > 0 ? (
            <SelectOptionList options={listedOptions} />
          ) : null}
          {groups && groups.length > 0 ? <SelectGroupList groups={groups} /> : null}
        </SelectPrimitive.Viewport>
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  </SelectPrimitive.Root>
  );
};
