"use client";

import type { ReactElement } from "react";
import { RichText } from "@/components/rich-text";
import { MarkdownView } from "@/components/markdown-view";

interface SlideMarkdownProps {
  text: string;
  className?: string;
  /** Titles and labels: inline marks only, no block margins. */
  compact?: boolean;
}

/**
 * Renders slide copy as Markdown (GFM + KaTeX), matching the book RichText stack.
 */
export const SlideMarkdown = ({
  text,
  className,
  compact = false,
}: SlideMarkdownProps): ReactElement => {
  if (!text.trim()) {
    return <span className={className} />;
  }
  if (compact) {
    return (
      <span className={className}>
        <MarkdownView markdown={text} compact />
      </span>
    );
  }
  return (
    <div
      className={`[&_table]:border-collapse [&_td]:border [&_td]:border-[var(--border-control)] [&_th]:border [&_th]:border-[var(--border-control)] ${className ?? ""}`}
    >
      <RichText markdown={text} />
    </div>
  );
};
