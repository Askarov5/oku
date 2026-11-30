"use client";

import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu";
import type { ComponentPropsWithoutRef, ReactElement, ReactNode } from "react";

type DropdownMenuProps = ComponentPropsWithoutRef<
  typeof DropdownMenuPrimitive.Root
>;

/** Non-modal by default so opening the menu does not hide the page scrollbar. */
export const DropdownMenu = ({
  modal = false,
  ...props
}: DropdownMenuProps): ReactElement => (
  <DropdownMenuPrimitive.Root modal={modal} {...props} />
);

export const DropdownMenuTrigger = DropdownMenuPrimitive.Trigger;

export interface DropdownMenuContentProps
  extends ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Content> {
  children: ReactNode;
}

export const DropdownMenuContent = ({
  className = "",
  sideOffset = 4,
  children,
  ...props
}: DropdownMenuContentProps): ReactElement => (
  <DropdownMenuPrimitive.Portal>
    <DropdownMenuPrimitive.Content
      sideOffset={sideOffset}
      className={[
        "z-30 w-[min(18rem,calc(100vw-2rem))] rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1 text-[var(--text-primary)] shadow-md",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      {children}
    </DropdownMenuPrimitive.Content>
  </DropdownMenuPrimitive.Portal>
);

export interface DropdownMenuItemProps
  extends ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Item> {
  label: ReactNode;
  detail?: ReactNode;
}

export const DropdownMenuItem = ({
  className = "",
  label,
  detail,
  ...props
}: DropdownMenuItemProps): ReactElement => (
  <DropdownMenuPrimitive.Item
    className={[
      "flex min-h-11 w-full cursor-pointer flex-col items-start justify-center rounded-[var(--rounded-xs)] px-3 py-2 text-left outline-none data-[highlighted]:bg-[var(--bg-hover)]",
      className,
    ]
      .filter(Boolean)
      .join(" ")}
    {...props}
  >
    <span className="text-sm font-semibold">{label}</span>
    {detail ? (
      <span className="text-xs text-[var(--text-secondary)]">{detail}</span>
    ) : null}
  </DropdownMenuPrimitive.Item>
);
