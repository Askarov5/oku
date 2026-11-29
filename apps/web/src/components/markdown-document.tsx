"use client";

import type { ReactElement } from "react";
import Markdown from "react-markdown";
import type { Components } from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import "katex/dist/katex.min.css";

export interface MarkdownViewProps {
  markdown: string;
  /** Extra element renderers. Page anchors in a unit body replace links. */
  components?: Components;
  /** A table cell: no paragraph margins. */
  compact?: boolean;
  /** The unit title's level. Headings in the Markdown start one step below it. */
  headingLevel?: number;
}

type HeadingTag = "h1" | "h2" | "h3" | "h4" | "h5" | "h6";

const HEADING_CLASS = [
  "",
  "mb-3 mt-8 text-3xl font-bold tracking-tight",
  "mb-3 mt-8 text-2xl font-bold tracking-tight",
  "mb-3 mt-8 text-xl font-bold tracking-tight",
  "mb-3 mt-8 text-lg font-semibold",
  "mb-2 mt-6 font-semibold",
  "mb-2 mt-6 text-sm font-semibold",
];

const REMARK_PLUGINS = [remarkGfm, remarkMath];
const REHYPE_PLUGINS = [rehypeKatex];

/** Stable heading map per parent level so react-markdown can reuse its tree. */
const HEADING_BY_PARENT: Components[] = [1, 2, 3, 4, 5, 6].map(
  (parentLevel) => {
    const render = (step: number) => {
      const level = Math.min(6, Math.max(1, parentLevel + step));
      const Tag = `h${level}` as HeadingTag;
      const className = HEADING_CLASS[level] ?? HEADING_CLASS[6];
      const Heading = ({
        node: _node,
        ...props
      }: {
        node?: unknown;
      }): ReactElement => <Tag className={className} {...props} />;
      Heading.displayName = "MarkdownHeading";
      return Heading;
    };
    return {
      h1: render(1),
      h2: render(2),
      h3: render(3),
      h4: render(4),
      h5: render(5),
      h6: render(6),
    };
  },
);

const baseComponents: Components = {
  p: ({ node: _node, ...props }) => <p className="my-4" {...props} />,
  ul: ({ node: _node, ...props }) => (
    <ul className="my-4 list-disc space-y-1 pl-6" {...props} />
  ),
  ol: ({ node: _node, ...props }) => (
    <ol className="my-4 list-decimal space-y-1 pl-6" {...props} />
  ),
  blockquote: ({ node: _node, ...props }) => (
    <blockquote
      className="my-4 rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] px-4 text-[var(--text-secondary)]"
      {...props}
    />
  ),
  hr: ({ node: _node, ...props }) => (
    <hr className="my-6 border-[var(--border-hairline)]" {...props} />
  ),
  table: ({ node: _node, ...props }) => (
    <div className="my-6 overflow-x-auto">
      <table className="w-full border-collapse text-sm" {...props} />
    </div>
  ),
  th: ({ node: _node, ...props }) => (
    <th
      className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-left font-semibold"
      {...props}
    />
  ),
  td: ({ node: _node, ...props }) => (
    <td
      className="border border-[var(--border-hairline)] px-3 py-2 align-top"
      {...props}
    />
  ),
  code: ({ node: _node, className, ...props }) => (
    <code
      className={`rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] bg-[color-mix(in_oklab,var(--bg-canvas)_70%,var(--border-hairline))] px-1.5 py-0.5 font-[family-name:var(--font-mono)] text-[0.9em] text-[var(--text-primary)] ${className ?? ""}`}
      {...props}
    />
  ),
  pre: ({ node: _node, ...props }) => (
    <pre
      className="my-4 overflow-x-auto rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 font-[family-name:var(--font-mono)] text-sm leading-relaxed text-[var(--text-primary)] [&_code]:border-0 [&_code]:bg-transparent [&_code]:p-0 [&_code]:text-[length:inherit] [&_code]:leading-[inherit] [&_code]:rounded-none"
      {...props}
    />
  ),
  a: ({ node: _node, ...props }) => (
    <a
      className="underline decoration-[var(--border-control)] underline-offset-4 hover:text-[var(--accent-ink)]"
      {...props}
    />
  ),
};

const compactComponents: Components = {
  p: ({ node: _node, ...props }) => <span {...props} />,
  h1: ({ node: _node, ...props }) => <span className="font-semibold" {...props} />,
  h2: ({ node: _node, ...props }) => <span className="font-semibold" {...props} />,
  h3: ({ node: _node, ...props }) => <span className="font-semibold" {...props} />,
  h4: ({ node: _node, ...props }) => <span className="font-semibold" {...props} />,
};

/** GFM and KaTeX for a finished Markdown block. Loaded apart from the shelf and quiz. */
export const MarkdownDocument = ({
  markdown,
  components,
  compact = false,
  headingLevel = 2,
}: MarkdownViewProps): ReactElement => {
  const body = (
    <Markdown
      remarkPlugins={REMARK_PLUGINS}
      rehypePlugins={REHYPE_PLUGINS}
      components={{
        ...baseComponents,
        ...(HEADING_BY_PARENT[Math.min(6, Math.max(1, headingLevel)) - 1] ??
          HEADING_BY_PARENT[1]),
        ...(compact ? compactComponents : {}),
        ...components,
      }}
    >
      {markdown}
    </Markdown>
  );
  // Compact mode is used inside <p>/<h*> (slide kickers/titles); a <div> would hydrate-break.
  if (compact) {
    return <>{body}</>;
  }
  return (
    <div className="[&_.katex-display]:my-4 [&_.katex-display]:overflow-x-auto">
      {body}
    </div>
  );
};
