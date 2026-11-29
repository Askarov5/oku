"use client";

import * as PopoverPrimitive from "@radix-ui/react-popover";
import type { ComponentPropsWithoutRef, ReactElement, ReactNode } from "react";

export const Popover = PopoverPrimitive.Root;
export const PopoverTrigger = PopoverPrimitive.Trigger;
export const PopoverAnchor = PopoverPrimitive.Anchor;

export interface PopoverContentProps
  extends ComponentPropsWithoutRef<typeof PopoverPrimitive.Content> {
  children: ReactNode;
}

export const PopoverContent = ({
  className = "",
  sideOffset = 4,
  align = "start",
  children,
  ...props
}: PopoverContentProps): ReactElement => (
  <PopoverPrimitive.Portal>
    <PopoverPrimitive.Content
      sideOffset={sideOffset}
      align={align}
      className={[
        "z-20 w-56 rounded-[var(--rounded-xs)] border border-[var(--border-control)] bg-[var(--bg-surface)] p-3 text-[var(--text-primary)] shadow-md outline-none",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      {children}
    </PopoverPrimitive.Content>
  </PopoverPrimitive.Portal>
);
