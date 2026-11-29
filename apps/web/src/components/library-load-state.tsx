import { Button, Notice } from "@oku/ui";
import type { ReactElement, ReactNode } from "react";

interface LibraryLoadStateProps {
  /** Shown while the request has not failed. */
  loadingLabel?: string;
  error?: string | null;
  onRetry?: () => void;
  retryLabel?: string;
  /** Extra control under the notice, such as Reload after a signed-out check. */
  extra?: ReactNode;
  className?: string;
}

/** The loading line, or the error notice and its retry, shared by the library screens. */
export const LibraryLoadState = ({
  loadingLabel,
  error,
  onRetry,
  retryLabel = "Try again",
  extra,
  className = "",
}: LibraryLoadStateProps): ReactElement => {
  if (error) {
    return (
      <div className={`flex flex-col items-start gap-3 ${className}`.trim()}>
        <Notice tone="error">{error}</Notice>
        {onRetry ? (
          <Button variant="ghost" onClick={onRetry}>
            {retryLabel}
          </Button>
        ) : null}
        {extra}
      </div>
    );
  }
  return (
    <p
      role="status"
      className={`text-[var(--text-secondary)] ${className}`.trim()}
    >
      {loadingLabel}
    </p>
  );
};
