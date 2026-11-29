"use client";

import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import type { ReactElement } from "react";
import { CheckIcon } from "./icons";

export interface CheckboxProps {
  checked: boolean;
  label: string;
  disabled?: boolean;
  describedBy?: string;
  className?: string;
  onChange: (checked: boolean) => void;
}

/** The label is the hit target. Checked state uses the vermilion accent. */
export const Checkbox = ({
  checked,
  label,
  disabled = false,
  describedBy,
  className = "",
  onChange,
}: CheckboxProps): ReactElement => (
  <label
    className={[
      "inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium",
      disabled ? "cursor-not-allowed opacity-50" : "",
      className,
    ]
      .filter(Boolean)
      .join(" ")}
  >
    <CheckboxPrimitive.Root
      checked={checked}
      disabled={disabled}
      aria-describedby={describedBy}
      onCheckedChange={(next) => onChange(next === true)}
      className="flex size-5 shrink-0 items-center justify-center rounded-[var(--rounded-xs)] border border-[var(--border-control)] bg-[var(--bg-canvas)] text-[var(--on-accent)] data-[state=checked]:border-transparent data-[state=checked]:bg-[var(--accent-primary)] coarse:size-6"
    >
      <CheckboxPrimitive.Indicator>
        <CheckIcon />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
    {label}
  </label>
);
