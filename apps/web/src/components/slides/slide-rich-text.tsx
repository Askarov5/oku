"use client";

import { Button, fieldClass } from "@oku/ui";
import Link from "@tiptap/extension-link";
import { Mathematics } from "@tiptap/extension-mathematics";
import { Table } from "@tiptap/extension-table";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import TableRow from "@tiptap/extension-table-row";
import { Markdown } from "@tiptap/markdown";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import type { ReactElement } from "react";
import { useEffect, useId, useRef, useState } from "react";
import "katex/dist/katex.min.css";

export interface SlideRichTextProps {
  id?: string;
  label?: string;
  value: string;
  onChange: (markdown: string) => void;
  disabled?: boolean;
  /** Inline-only editor for titles and labels (no headings or tables). */
  compact?: boolean;
  className?: string;
  minHeightClassName?: string;
}

const TABLE_SIZE_MIN = 1;
const TABLE_SIZE_MAX = 8;

/** Collapse insignificant Markdown differences so parent re-saves don't remount. */
export const normalizeEditorMarkdown = (markdown: string): string =>
  markdown
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

const clampTableSize = (value: number, fallback: number): number => {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(TABLE_SIZE_MAX, Math.max(TABLE_SIZE_MIN, Math.round(value)));
};

const toolbarButtonClass = (active: boolean): string =>
  `rounded-[var(--rounded-xs)] px-2 py-1 font-[family-name:var(--font-mono)] text-xs ${
    active
      ? "bg-[var(--bg-canvas)] text-[var(--text-primary)]"
      : "text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]"
  }`;

/** ProseMirror content styles: tables, lists, code, and links stay readable in the field. */
const editorContentClass = (
  minHeightClassName: string,
  compact: boolean,
): string =>
  [
    "max-w-none px-3 py-2 text-sm leading-6 text-[var(--text-primary)] outline-none",
    minHeightClassName,
    "[&_a]:underline [&_a]:decoration-[var(--border-control)] [&_a]:underline-offset-2",
    "[&_blockquote]:my-2 [&_blockquote]:border-l-2 [&_blockquote]:border-[var(--border-control)] [&_blockquote]:pl-3 [&_blockquote]:text-[var(--text-secondary)]",
    "[&_code]:rounded-[var(--rounded-xs)] [&_code]:border [&_code]:border-[var(--border-hairline)] [&_code]:bg-[color-mix(in_oklab,var(--bg-canvas)_70%,var(--border-hairline))] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-[family-name:var(--font-mono)] [&_code]:text-[0.9em]",
    "[&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5",
    "[&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5",
    "[&_li]:my-0.5",
    "[&_p]:my-1.5 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0",
    "[&_pre]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded-[var(--rounded-xs)] [&_pre]:border [&_pre]:border-[var(--border-hairline)] [&_pre]:bg-[var(--bg-surface)] [&_pre]:px-3 [&_pre]:py-2.5 [&_pre]:font-[family-name:var(--font-mono)] [&_pre]:text-xs [&_pre]:leading-relaxed",
    "[&_pre_code]:border-0 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:text-[length:inherit] [&_pre_code]:leading-[inherit] [&_pre_code]:rounded-none",
    "[&_s]:line-through",
    "[&_table]:my-3 [&_table]:w-full [&_table]:border-collapse [&_table]:border [&_table]:border-[var(--border-control)]",
    "[&_td]:border [&_td]:border-[var(--border-control)] [&_td]:px-2.5 [&_td]:py-1.5 [&_td]:align-top [&_td]:min-w-[3rem]",
    "[&_th]:border [&_th]:border-[var(--border-control)] [&_th]:bg-[var(--bg-surface)] [&_th]:px-2.5 [&_th]:py-1.5 [&_th]:text-left [&_th]:font-semibold [&_th]:align-top [&_th]:min-w-[3rem]",
    "[&_.selectedCell]:bg-[color-mix(in_oklab,var(--accent-ink)_12%,transparent)]",
    "[&_.column-resize-handle]:pointer-events-none",
    compact ? "[&_p]:m-0" : "",
  ]
    .filter(Boolean)
    .join(" ");

interface TableInsertPopoverProps {
  open: boolean;
  disabled: boolean;
  onClose: () => void;
  onInsert: (rows: number, cols: number) => void;
}

const TableInsertPopover = ({
  open,
  disabled,
  onClose,
  onInsert,
}: TableInsertPopoverProps): ReactElement | null => {
  const [rows, setRows] = useState(2);
  const [cols, setCols] = useState(2);

  useEffect(() => {
    if (!open) return;
    setRows(2);
    setCols(2);
  }, [open]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-label="Insert table size"
      className="absolute left-0 top-full z-20 mt-1 w-56 rounded-[var(--rounded-xs)] border border-[var(--border-control)] bg-[var(--bg-surface)] p-3 shadow-md"
    >
      <div className="grid grid-cols-2 gap-2">
        <label className="block text-xs text-[var(--text-secondary)]">
          Rows
          <input
            type="number"
            min={TABLE_SIZE_MIN}
            max={TABLE_SIZE_MAX}
            value={rows}
            disabled={disabled}
            onChange={(event) =>
              setRows(clampTableSize(Number(event.target.value), 2))
            }
            className={`${fieldClass} mt-1`}
          />
        </label>
        <label className="block text-xs text-[var(--text-secondary)]">
          Columns
          <input
            type="number"
            min={TABLE_SIZE_MIN}
            max={TABLE_SIZE_MAX}
            value={cols}
            disabled={disabled}
            onChange={(event) =>
              setCols(clampTableSize(Number(event.target.value), 2))
            }
            className={`${fieldClass} mt-1`}
          />
        </label>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          disabled={disabled}
          onClick={() => {
            onInsert(rows, cols);
            onClose();
          }}
        >
          Insert
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={disabled}
          onClick={onClose}
        >
          Cancel
        </Button>
      </div>
    </div>
  );
};

interface ToolbarProps {
  editor: Editor;
  disabled: boolean;
  compact: boolean;
}

const SlideRichTextToolbar = ({
  editor,
  disabled,
  compact,
}: ToolbarProps): ReactElement => {
  const [tableMenuOpen, setTableMenuOpen] = useState(false);
  const tableMenuRef = useRef<HTMLDivElement | null>(null);
  const tableMenuId = useId();

  const inTable = useEditorState({
    editor,
    selector: ({ editor: current }) =>
      Boolean(current?.isActive("table")),
  });

  useEffect(() => {
    if (!tableMenuOpen) return undefined;
    const onPointerDown = (event: MouseEvent): void => {
      const node = tableMenuRef.current;
      if (!node || node.contains(event.target as Node)) return;
      setTableMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") setTableMenuOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [tableMenuOpen]);

  return (
    <div className="flex flex-wrap gap-1 border-b border-[var(--border-hairline)] px-2 py-1.5">
      <button
        type="button"
        className={toolbarButtonClass(editor.isActive("bold"))}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleBold().run()}
      >
        Bold
      </button>
      <button
        type="button"
        className={toolbarButtonClass(editor.isActive("italic"))}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleItalic().run()}
      >
        Italic
      </button>
      <button
        type="button"
        className={toolbarButtonClass(editor.isActive("strike"))}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleStrike().run()}
      >
        Strike
      </button>
      <button
        type="button"
        className={toolbarButtonClass(editor.isActive("code"))}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleCode().run()}
      >
        Code
      </button>
      {!compact ? (
        <>
          <button
            type="button"
            className={toolbarButtonClass(editor.isActive("bulletList"))}
            disabled={disabled}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
          >
            List
          </button>
          <button
            type="button"
            className={toolbarButtonClass(editor.isActive("orderedList"))}
            disabled={disabled}
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
          >
            Numbered
          </button>
          <button
            type="button"
            className={toolbarButtonClass(editor.isActive("blockquote"))}
            disabled={disabled}
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
          >
            Quote
          </button>
        </>
      ) : null}
      <button
        type="button"
        className={toolbarButtonClass(editor.isActive("link"))}
        disabled={disabled}
        onClick={() => {
          const previous = editor.getAttributes("link").href as
            | string
            | undefined;
          const href = window.prompt("Link URL", previous ?? "https://");
          if (href === null) return;
          if (href === "") {
            editor.chain().focus().unsetLink().run();
            return;
          }
          editor.chain().focus().setLink({ href }).run();
        }}
      >
        Link
      </button>
      <button
        type="button"
        className={toolbarButtonClass(false)}
        disabled={disabled}
        onClick={() => {
          const latex = window.prompt("KaTeX expression", "x^2");
          if (!latex) return;
          editor.chain().focus().insertInlineMath({ latex }).run();
        }}
      >
        Math
      </button>
      {!compact ? (
        <>
          <div ref={tableMenuRef} className="relative">
            <button
              type="button"
              className={toolbarButtonClass(
                editor.isActive("table") || tableMenuOpen,
              )}
              disabled={disabled}
              aria-expanded={tableMenuOpen}
              aria-controls={tableMenuId}
              onClick={() => setTableMenuOpen((open) => !open)}
            >
              Table
            </button>
            <div id={tableMenuId}>
              <TableInsertPopover
                open={tableMenuOpen}
                disabled={disabled}
                onClose={() => setTableMenuOpen(false)}
                onInsert={(rows, cols) => {
                  editor
                    .chain()
                    .focus()
                    .insertTable({
                      rows,
                      cols,
                      withHeaderRow: true,
                    })
                    .run();
                }}
              />
            </div>
          </div>
          {inTable ? (
            <>
              <span
                aria-hidden
                className="mx-0.5 self-center text-[var(--border-control)]"
              >
                |
              </span>
              <button
                type="button"
                className={toolbarButtonClass(false)}
                disabled={disabled}
                onClick={() => editor.chain().focus().addRowAfter().run()}
              >
                + Row
              </button>
              <button
                type="button"
                className={toolbarButtonClass(false)}
                disabled={disabled}
                onClick={() => editor.chain().focus().addColumnAfter().run()}
              >
                + Col
              </button>
              <button
                type="button"
                className={toolbarButtonClass(false)}
                disabled={disabled || !editor.can().deleteRow()}
                onClick={() => editor.chain().focus().deleteRow().run()}
              >
                − Row
              </button>
              <button
                type="button"
                className={toolbarButtonClass(false)}
                disabled={disabled || !editor.can().deleteColumn()}
                onClick={() => editor.chain().focus().deleteColumn().run()}
              >
                − Col
              </button>
              <button
                type="button"
                className={toolbarButtonClass(false)}
                disabled={disabled}
                onClick={() => editor.chain().focus().deleteTable().run()}
              >
                Delete table
              </button>
            </>
          ) : null}
        </>
      ) : null}
    </div>
  );
};

/**
 * Free Tiptap editor that stores Markdown strings for slide fields.
 * Loaded only on the client (dynamic import from the slides panel).
 */
export const SlideRichText = ({
  id,
  label,
  value,
  onChange,
  disabled = false,
  compact = false,
  className = "",
  minHeightClassName = "min-h-[4.5rem]",
}: SlideRichTextProps): ReactElement => {
  const focusedRef = useRef(false);

  const editor = useEditor({
    immediatelyRender: false,
    editable: !disabled,
    extensions: compact
      ? [
          StarterKit.configure({
            heading: false,
            bulletList: false,
            orderedList: false,
            blockquote: false,
            codeBlock: false,
            horizontalRule: false,
            listItem: false,
          }),
          Link.configure({ openOnClick: false, autolink: true }),
          Mathematics.configure({
            katexOptions: { throwOnError: false },
          }),
          Markdown,
        ]
      : [
          StarterKit,
          Link.configure({ openOnClick: false, autolink: true }),
          Table.configure({ resizable: false }),
          TableRow,
          TableHeader,
          TableCell,
          Mathematics.configure({
            katexOptions: { throwOnError: false },
          }),
          Markdown,
        ],
    content: value || "",
    contentType: value ? "markdown" : undefined,
    editorProps: {
      attributes: {
        id: id ?? "",
        class: editorContentClass(minHeightClassName, compact),
        ...(label ? { "aria-label": label } : {}),
      },
    },
    onFocus: () => {
      focusedRef.current = true;
    },
    onBlur: () => {
      focusedRef.current = false;
    },
    onUpdate: ({ editor: current }) => {
      onChange(current.getMarkdown());
    },
  });

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!disabled);
  }, [disabled, editor]);

  useEffect(() => {
    if (!editor) return;
    // Don't fight the caret while the teacher is typing; parent autosave often
    // re-sends Markdown with harmless whitespace differences.
    if (focusedRef.current || editor.isFocused) return;
    const current = editor.getMarkdown();
    if (
      normalizeEditorMarkdown(value || "") ===
      normalizeEditorMarkdown(current || "")
    ) {
      return;
    }
    editor.commands.setContent(value || "", {
      contentType: value ? "markdown" : undefined,
    });
  }, [editor, value]);

  if (!editor) {
    return (
      <div
        className={`rounded-[var(--rounded-xs)] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-secondary)] ${minHeightClassName} ${className}`}
      >
        Loading editor…
      </div>
    );
  }

  return (
    <div
      className={`overflow-visible rounded-[var(--rounded-xs)] border border-[var(--border-control)] bg-[var(--bg-canvas)] ${className}`}
    >
      <SlideRichTextToolbar
        editor={editor}
        disabled={disabled}
        compact={compact}
      />
      <EditorContent editor={editor} />
    </div>
  );
};
