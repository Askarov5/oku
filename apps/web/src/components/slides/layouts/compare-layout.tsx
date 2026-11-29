import type { ReactElement } from "react";
import { SlideMarkdown } from "@/components/slides/slide-markdown";
import { slideItemsToMarkdown } from "@/lib/slides/item-markdown";
import type { CompareSlide } from "@/lib/slides";

export const CompareLayout = ({
  slide,
}: {
  slide: CompareSlide;
}): ReactElement => (
  <div className="flex h-full flex-col px-[100px] py-[90px]">
    <h2 className="text-[64px] font-bold leading-[1.1] tracking-[-0.02em] text-[var(--text-primary)]">
      <SlideMarkdown text={slide.title} compact />
    </h2>
    <div className="mt-14 grid flex-1 grid-cols-2 gap-16">
      {[slide.left, slide.right].map((column, side) => (
        <div
          key={side}
          className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-12 py-10"
        >
          <p className="font-[family-name:var(--font-mono)] text-[28px] font-semibold uppercase tracking-wide text-[var(--accent-ink)]">
            <SlideMarkdown text={column.label} compact />
          </p>
          <div className="mt-8 text-[34px] leading-[1.35] text-[var(--text-primary)] [&_ol]:my-0 [&_ol]:list-decimal [&_ol]:space-y-4 [&_ol]:pl-10 [&_p]:my-3 [&_p]:first:mt-0 [&_ul]:my-0 [&_ul]:list-disc [&_ul]:space-y-4 [&_ul]:pl-10">
            <SlideMarkdown
              text={slideItemsToMarkdown(column.points, "bullet")}
            />
          </div>
        </div>
      ))}
    </div>
  </div>
);
