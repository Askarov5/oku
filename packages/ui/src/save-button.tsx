import type { ReactElement } from "react";
import { Button } from "./button";

export interface SaveButtonProps {
  dirty: boolean;
  saving: boolean;
  justSaved: boolean;
  idleLabel: string;
  readOnly?: boolean;
  onSave?: () => void;
  className?: string;
}

/** Save control with Saving… / Saved / idle label for studio panels. */
export const SaveButton = ({
  dirty,
  saving,
  justSaved,
  idleLabel,
  readOnly = false,
  onSave,
  className = "",
}: SaveButtonProps): ReactElement | null => {
  if (!onSave) {
    return null;
  }

  const canSave = !readOnly && dirty && !saving;
  const label = saving
    ? "Saving…"
    : justSaved && !dirty
      ? "Saved"
      : idleLabel;

  return (
    <Button
      variant={dirty ? "primary" : "secondary"}
      size="sm"
      disabled={!canSave}
      onClick={onSave}
      className={className}
    >
      {label}
    </Button>
  );
};
