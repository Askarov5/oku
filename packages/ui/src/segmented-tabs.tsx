import type { KeyboardEventHandler, ReactElement, ReactNode } from "react";

export interface SegmentedTabItem {
  id: string;
  label: ReactNode;
  icon?: ReactNode;
}

export interface SegmentedTabsProps {
  items: SegmentedTabItem[];
  value: string;
  onChange: (id: string) => void;
  ariaLabel?: string;
  className?: string;
  /** Extra classes applied to every button (for example `flex-1 justify-center`). */
  itemClassName?: string;
  /** "tabs" renders a tablist; "pressed" renders a button group with aria-pressed. */
  semantics?: "tabs" | "pressed";
  /** Tab buttons get `${idPrefix}${item.id}` ids so a panel can reference them. */
  idPrefix?: string;
  /** id of the tabpanel the tabs control (tabs semantics only). */
  controls?: string;
  /** Lets a parent own roving-keyboard handling (ArrowLeft/Right). */
  onKeyDown?: KeyboardEventHandler<HTMLDivElement>;
}

const BUTTON_BASE =
  "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-[var(--rounded-xs)] border px-3.5 py-2 text-sm font-semibold transition-colors";
const BUTTON_SELECTED =
  "border-transparent bg-[var(--accent-secondary)] text-[var(--on-accent-secondary)]";
const BUTTON_IDLE =
  "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]";

export const SegmentedTabs = ({
  items,
  value,
  onChange,
  ariaLabel,
  className = "",
  itemClassName = "",
  semantics = "tabs",
  idPrefix,
  controls,
  onKeyDown,
}: SegmentedTabsProps): ReactElement => {
  const isTabs = semantics === "tabs";
  return (
    <div
      role={isTabs ? "tablist" : "group"}
      aria-label={ariaLabel}
      onKeyDown={onKeyDown}
      className={`flex gap-2 ${className}`.trim()}
    >
      {items.map((item) => {
        const selected = item.id === value;
        const stateClass = selected ? BUTTON_SELECTED : BUTTON_IDLE;
        const classes = `${BUTTON_BASE} ${stateClass} ${itemClassName}`.trim();
        return isTabs ? (
          <button
            key={item.id}
            id={idPrefix ? `${idPrefix}${item.id}` : undefined}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={controls}
            tabIndex={onKeyDown ? (selected ? 0 : -1) : undefined}
            onClick={() => onChange(item.id)}
            className={classes}
          >
            {item.icon}
            {item.label}
          </button>
        ) : (
          <button
            key={item.id}
            id={idPrefix ? `${idPrefix}${item.id}` : undefined}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(item.id)}
            className={classes}
          >
            {item.icon}
            {item.label}
          </button>
        );
      })}
    </div>
  );
};
