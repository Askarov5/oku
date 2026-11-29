"use client";

import type { ReactElement } from "react";
import "katex/dist/katex.min.css";
import {
  renderBlockMath,
  renderInlineMathNodes,
} from "@/lib/slides";

interface InlineMathTextProps {
  text: string;
  className?: string;
}

export const InlineMathText = ({
  text,
  className,
}: InlineMathTextProps): ReactElement => (
  <span className={className}>{renderInlineMathNodes(text)}</span>
);

interface BlockMathProps {
  expr: string;
  className?: string;
}

export const BlockMath = ({ expr, className }: BlockMathProps): ReactElement => {
  const html = renderBlockMath(expr);
  const looksLikeHtml = html.includes("katex");
  if (!looksLikeHtml) {
    return (
      <div
        className={`font-[family-name:var(--font-mono)] ${className ?? ""}`}
      >
        {expr}
      </div>
    );
  }
  return (
    <div
      className={className}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};
