import type { ReactElement } from "react";
import { BlockMath } from "@/components/slides/slide-math";
import { SlideMarkdown } from "@/components/slides/slide-markdown";
import { slideItemsToMarkdown } from "@/lib/slides/item-markdown";
import type { StepsSlide } from "@/lib/slides";

export const StepsLayout = ({ slide }: { slide: StepsSlide }): ReactElement => (
  <div className="flex h-full flex-col px-[120px] py-[90px]">
    <h2 className="max-w-[1500px] text-[64px] font-bold leading-[1.1] tracking-[-0.02em] text-[var(--text-primary)]">
      <SlideMarkdown text={slide.title} compact />
    </h2>
    <div className="mt-12 flex-1 text-[36px] leading-[1.35] text-[var(--text-primary)] [&_ol]:my-0 [&_ol]:list-decimal [&_ol]:space-y-5 [&_ol]:pl-14 [&_p]:my-3 [&_p]:first:mt-0 [&_ul]:my-0 [&_ul]:list-disc [&_ul]:space-y-5 [&_ul]:pl-14">
      <SlideMarkdown text={slideItemsToMarkdown(slide.steps, "ordered")} />
    </div>
    {slide.formula ? (
      <div className="mt-auto rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-10 py-7">
        <BlockMath
          expr={slide.formula}
          className="text-[36px] text-[var(--text-primary)]"
        />
      </div>
    ) : null}
  </div>
);
