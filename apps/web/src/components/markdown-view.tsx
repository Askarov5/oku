"use client";

import dynamic from "next/dynamic";
import type { ReactElement } from "react";
import type { MarkdownViewProps } from "@/components/markdown-document";

export type { MarkdownViewProps };

const MarkdownDocument = dynamic(
  () =>
    import("@/components/markdown-document").then((mod) => mod.MarkdownDocument),
);

/** GFM and KaTeX, loaded when a block is actually drawn. */
export const MarkdownView = (props: MarkdownViewProps): ReactElement => (
  <MarkdownDocument {...props} />
);
