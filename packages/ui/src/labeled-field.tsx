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
  children: ReactNode;
  className?: string;
}

/** Label with optional HelpMark, wiring htmlFor and aria-describedby onto the control. */
export const LabeledField = ({
  label,
  hint,
  children,
  className = "",
}: LabeledFieldProps): ReactElement => {
  const fieldId = useId();
  const hintId = useId();
  const control = isValidElement<{
    id?: string;
    "aria-describedby"?: string;
  }>(children)
    ? cloneElement(
        children,
        hint
          ? { id: fieldId, "aria-describedby": hintId }
          : { id: fieldId },
      )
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
    </div>
  );
};
