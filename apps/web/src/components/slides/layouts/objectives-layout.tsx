import type { ReactElement } from "react";
import { SlideMarkdown } from "@/components/slides/slide-markdown";
import { slideItemsToMarkdown } from "@/lib/slides/item-markdown";
import type { ObjectivesSlide } from "@/lib/slides";

export const ObjectivesLayout = ({
  slide,
}: {
  slide: ObjectivesSlide;
}): ReactElement => (
  <div className="flex h-full flex-col justify-center px-[120px] py-[100px]">
    <p className="mb-6 font-[family-name:var(--font-mono)] text-[28px] font-semibold tracking-wide text-[var(--accent-ink)]">
      Objectives
    </p>
    <h2 className="max-w-[1500px] text-[64px] font-bold leading-[1.1] tracking-[-0.02em] text-[var(--text-primary)]">
      <SlideMarkdown text={slide.title} compact />
    </h2>
    <div className="mt-14 max-w-[1300px] text-[40px] leading-[1.35] text-[var(--text-primary)] [&_ol]:my-0 [&_ol]:list-decimal [&_ol]:space-y-6 [&_ol]:pl-14 [&_p]:my-4 [&_p]:first:mt-0 [&_ul]:my-0 [&_ul]:list-disc [&_ul]:space-y-6 [&_ul]:pl-14">
      <SlideMarkdown text={slideItemsToMarkdown(slide.items, "ordered")} />
    </div>
  </div>
);
