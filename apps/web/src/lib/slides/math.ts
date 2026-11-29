import katex from "katex";
import type { ReactElement } from "react";
import { createElement, Fragment } from "react";

const INLINE_MATH = /\$([^$\n]+?)\$/g;

export const renderBlockMath = (expr: string): string => {
  const cleaned = expr.trim().replace(/^\$+|\$+$/g, "");
  try {
    return katex.renderToString(cleaned, {
      displayMode: true,
      throwOnError: false,
    });
  } catch {
    return cleaned;
  }
};

export const renderInlineMathHtml = (expr: string): string => {
  const cleaned = expr.trim().replace(/^\$+|\$+$/g, "");
  try {
    return katex.renderToString(cleaned, {
      displayMode: false,
      throwOnError: false,
    });
  } catch {
    return cleaned;
  }
};

/** Split plain text that may contain `$...$` into text and math HTML nodes. */
export const renderInlineMathNodes = (text: string): ReactElement => {
  const parts: ReactElement[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  const re = new RegExp(INLINE_MATH.source, "g");
  while ((match = re.exec(text)) !== null) {
    if (match.index > last) {
      parts.push(
        createElement(
          Fragment,
          { key: `t-${last}` },
          text.slice(last, match.index),
        ),
      );
    }
    const html = renderInlineMathHtml(match[1] ?? "");
    parts.push(
      createElement("span", {
        key: `m-${match.index}`,
        dangerouslySetInnerHTML: { __html: html },
      }),
    );
    last = match.index + match[0].length;
  }
  if (last < text.length) {
    parts.push(createElement(Fragment, { key: `t-${last}` }, text.slice(last)));
  }
  if (parts.length === 0) {
    return createElement(Fragment, null, text);
  }
  return createElement(Fragment, null, ...parts);
};
