"use client";

import type { ReactElement } from "react";
import { useEffect, useId, useRef, useState } from "react";

export interface HelpMarkProps {
  /** Name of the control, used in the button’s accessible name. */
  label: string;
  /**
   * Id of the note. Pass the same id as a field’s aria-describedby when the
   * note belongs to that field. A generated id is used when this is omitted.
   */
  tooltipId?: string;
  /** Opens toward the content. Use start beside a heading, end at the end of a label row. */
  align?: "start" | "end";
  children: string;
}

interface Anchor {
  left: number;
  top: number;
  above: boolean;
  side: boolean;
}

/**
 * A “?” beside a label. Hover and keyboard focus open the note. A tap pins it
 * until the next tap outside, because a phone cannot hover. Escape hides it
 * and leaves focus where it is. A coarse pointer gets a 44px target; a mouse
 * gets 24px. The note is position:fixed so a scrolling list cannot clip it.
 */
export const HelpMark = ({
  label,
  tooltipId,
  align = "end",
  children,
}: HelpMarkProps): ReactElement => {
  const generatedId = useId();
  const noteId = tooltipId ?? generatedId;
  const rootRef = useRef<HTMLSpanElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const [pinned, setPinned] = useState(false);
  const [hot, setHot] = useState(false);
  const [focused, setFocused] = useState(false);
  const [suppressed, setSuppressed] = useState(false);

  const place = (): void => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = 256;
    const margin = 12;
    const above = window.innerHeight - rect.bottom < 168;
    const side =
      align === "start" && window.innerWidth - rect.right > width + margin;
    const rawLeft = side
      ? rect.right
      : align === "end"
        ? rect.right - width
        : rect.left;
    const left = Math.max(
      margin,
      Math.min(rawLeft, window.innerWidth - width - margin),
    );
    setAnchor({
      left,
      top: side ? rect.top : above ? rect.top : rect.bottom,
      above,
      side,
    });
  };

  const open = (pinned || hot || focused) && !suppressed;

  useEffect(() => {
    if (!pinned) return;
    const close = (event: PointerEvent): void => {
      const target = event.target;
      if (target instanceof Node && rootRef.current?.contains(target)) return;
      setPinned(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [pinned]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "Escape") return;
      const button = buttonRef.current;
      if (!button) return;
      const showing = pinned || hot || focused;
      if (!showing) return;
      event.preventDefault();
      event.stopPropagation();
      setPinned(false);
      setSuppressed(true);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [pinned, hot, focused]);

  useEffect(() => {
    if (!open) return;
    place();
    const onMove = (): void => place();
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    return () => {
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
    };
  }, [open, align]);

  const visible = anchor !== null && open;

  return (
    <span
      ref={rootRef}
      className="group/hint relative inline-flex shrink-0"
      onPointerEnter={() => {
        setHot(true);
        setSuppressed(false);
        place();
      }}
      onPointerLeave={() => {
        setHot(false);
        if (document.activeElement !== buttonRef.current) {
          setSuppressed(false);
        }
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-label={`About ${label}`}
        aria-describedby={noteId}
        aria-expanded={pinned}
        className="inline-flex size-6 items-center justify-center rounded-full border border-[var(--border-control)] text-xs leading-none text-[var(--text-secondary)] hover:border-[var(--text-primary)] hover:text-[var(--text-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-secondary)] coarse:size-11"
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation();
          place();
          setSuppressed(false);
          setPinned((value) => !value);
        }}
        onFocus={() => {
          setFocused(true);
          setSuppressed(false);
          place();
        }}
        onBlur={() => {
          setFocused(false);
          setSuppressed(false);
        }}
      >
        <span aria-hidden="true">?</span>
      </button>
      <span id={noteId} className="sr-only">
        {children}
      </span>
      {anchor && visible ? (
        <span
          role="tooltip"
          className="fixed z-40 w-64 max-w-[calc(100vw-1.5rem)]"
          style={
            anchor.side
              ? { left: anchor.left, top: anchor.top, paddingLeft: 8 }
              : anchor.above
                ? {
                    left: anchor.left,
                    bottom: window.innerHeight - anchor.top,
                    paddingBottom: 6,
                  }
                : { left: anchor.left, top: anchor.top, paddingTop: 6 }
          }
        >
          <span className="block rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-left text-xs font-normal normal-case leading-5 tracking-normal text-[var(--text-primary)]">
            {children}
          </span>
        </span>
      ) : null}
    </span>
  );
};
