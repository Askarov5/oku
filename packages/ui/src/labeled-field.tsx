"use client";

import {
  cloneElement,
  isValidElement,
  useId,
  type ReactElement,
  type ReactNode,
} from "react";
import { HelpMark } from "./help-mark";

export interface LabeledFieldProps {
  label: string;
  /** Shown beside the label only when it adds a rule the label does not already state. */
  hint?: string;
  /** Shown under the control and announced with it. */
  error?: string;
  children: ReactNode;
  className?: string;
}

interface FieldControlProps {
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
}

/** Label with optional HelpMark, wiring htmlFor and aria-describedby onto the control. */
export const LabeledField = ({
  label,
  hint,
  error,
  children,
  className = "",
}: LabeledFieldProps): ReactElement => {
  const fieldId = useId();
  const hintId = useId();
  const errorId = useId();
  const describedBy = [hint ? hintId : undefined, error ? errorId : undefined]
    .filter((id): id is string => id !== undefined)
    .join(" ");
  const control = isValidElement<FieldControlProps>(children)
    ? cloneElement(children, {
        id: fieldId,
        ...(describedBy ? { "aria-describedby": describedBy } : {}),
        ...(error ? { "aria-invalid": true } : {}),
      })
    : children;
  return (
    <div className={`text-sm ${className}`}>
      <span className="flex items-center justify-between gap-2">
        <label htmlFor={fieldId}>{label}</label>
        {hint ? (
          <HelpMark label={label} tooltipId={hintId}>
            {hint}
          </HelpMark>
        ) : null}
      </span>
      {control}
      {error ? (
        <p id={errorId} className="mt-1 text-xs text-[var(--accent-primary)]">
          {error}
        </p>
      ) : null}
    </div>
  );
};
