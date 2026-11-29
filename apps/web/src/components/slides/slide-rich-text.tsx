"use client";

import Link from "@tiptap/extension-link";
import { Mathematics } from "@tiptap/extension-mathematics";
import { Table } from "@tiptap/extension-table";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import TableRow from "@tiptap/extension-table-row";
import { Markdown } from "@tiptap/markdown";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import type { ReactElement } from "react";
import { useEffect } from "react";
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
    "[&_code]:rounded-[var(--rounded-xs)] [&_code]:bg-[color-mix(in_oklab,var(--bg-surface)_80%,var(--border-hairline))] [&_code]:px-1 [&_code]:font-mono [&_code]:text-[0.9em]",
    "[&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5",
    "[&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5",
    "[&_li]:my-0.5",
    "[&_p]:my-1.5 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0",
    "[&_pre]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded-[var(--rounded-xs)] [&_pre]:border [&_pre]:border-[var(--border-hairline)] [&_pre]:bg-[var(--bg-surface)] [&_pre]:p-2 [&_pre]:font-mono [&_pre]:text-xs",
    // Tables need explicit borders — ProseMirror tables ship with none.
    "[&_table]:my-3 [&_table]:w-full [&_table]:border-collapse [&_table]:border [&_table]:border-[var(--border-control)]",
    "[&_td]:border [&_td]:border-[var(--border-control)] [&_td]:px-2.5 [&_td]:py-1.5 [&_td]:align-top [&_td]:min-w-[3rem]",
    "[&_th]:border [&_th]:border-[var(--border-control)] [&_th]:bg-[var(--bg-surface)] [&_th]:px-2.5 [&_th]:py-1.5 [&_th]:text-left [&_th]:font-semibold [&_th]:align-top [&_th]:min-w-[3rem]",
    "[&_.selectedCell]:bg-[color-mix(in_oklab,var(--accent-ink)_12%,transparent)]",
    "[&_.column-resize-handle]:pointer-events-none",
    compact ? "[&_p]:m-0" : "",
  ]
    .filter(Boolean)
    .join(" ");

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
    const current = editor.getMarkdown();
    if ((value || "") === (current || "")) return;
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
      className={`overflow-hidden rounded-[var(--rounded-xs)] border border-[var(--border-control)] bg-[var(--bg-canvas)] ${className}`}
    >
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
              className={toolbarButtonClass(editor.isActive("table"))}
              disabled={disabled}
              onClick={() =>
                editor
                  .chain()
                  .focus()
                  .insertTable({ rows: 2, cols: 2, withHeaderRow: true })
                  .run()
              }
            >
              Table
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
      </div>
      <EditorContent editor={editor} />
    </div>
  );
};
