"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import type { ReactElement, ReactNode } from "react";

type DialogWidth = "lg" | "2xl" | "5xl";

export interface DialogProps {
  titleId: string;
  title: string;
  description?: ReactNode;
  /** Action beside the title, such as the contents refresh button. */
  titleAction?: ReactNode;
  /** Extra header content under the description, such as role tabs. */
  headerExtra?: ReactNode;
  maxWidth: DialogWidth;
  busy?: boolean;
  onClose: () => void;
  children: ReactNode;
  /** Optional; omit for overlays that carry their own close control. */
  footer?: ReactNode;
  open?: boolean;
}

const FRAME: Record<DialogWidth, string> = {
  lg: "max-h-[min(40rem,calc(100dvh-2rem))] max-w-lg",
  "2xl": "max-h-[min(44rem,calc(100dvh-2rem))] max-w-2xl",
  "5xl": "max-h-[min(48rem,calc(100dvh-2rem))] max-w-5xl",
};

/**
 * Shared overlay and dialog frame. Escape and outside click defer `onClose` so
 * a follow-up `window.confirm` is not cancelled by the same keyup.
 */
export const Dialog = ({
  titleId,
  title,
  description,
  titleAction,
  headerExtra,
  maxWidth,
  busy = false,
  onClose,
  children,
  footer,
  open = true,
}: DialogProps): ReactElement => {
  const deferClose = (): void => {
    window.setTimeout(onClose, 0);
  };

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(next) => {
        if (!next && !busy) {
          deferClose();
        }
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[rgb(18_22_28/0.6)]" />
        <DialogPrimitive.Content
          aria-labelledby={titleId}
          className={`fixed inset-x-4 bottom-4 z-50 flex w-auto flex-col rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 ${FRAME[maxWidth]} sm:w-full`}
          onEscapeKeyDown={(event) => {
            if (busy) {
              event.preventDefault();
              return;
            }
            event.preventDefault();
            deferClose();
          }}
          onInteractOutside={(event) => {
            if (busy) {
              event.preventDefault();
            }
          }}
          onPointerDownOutside={(event) => {
            if (busy) {
              event.preventDefault();
            }
          }}
        >
          <div className="border-b border-[var(--border-hairline)] px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <DialogPrimitive.Title
                id={titleId}
                className="text-base font-semibold"
              >
                {title}
              </DialogPrimitive.Title>
              {titleAction}
            </div>
            {description ? (
              <DialogPrimitive.Description asChild>
                <div className="mt-1 text-xs text-[var(--text-secondary)]">
                  {description}
                </div>
              </DialogPrimitive.Description>
            ) : (
              <DialogPrimitive.Description className="sr-only">
                {title}
              </DialogPrimitive.Description>
            )}
            {headerExtra}
          </div>
          {children}
          {footer}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};

/** Alias kept for call sites that still name the old frame. */
export const AdminDialog = Dialog;
