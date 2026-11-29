import type { ReactElement } from "react";
import { SlideMarkdown } from "@/components/slides/slide-markdown";
import type { TitleSlide } from "@/lib/slides";

export const TitleLayout = ({ slide }: { slide: TitleSlide }): ReactElement => (
  <div className="flex h-full flex-col justify-center px-[120px] py-[100px]">
    {slide.kicker ? (
      <p className="mb-8 font-[family-name:var(--font-mono)] text-[28px] font-semibold tracking-wide text-[var(--accent-ink)]">
        <SlideMarkdown text={slide.kicker} compact />
      </p>
    ) : null}
    <h1 className="max-w-[1400px] text-[92px] font-bold leading-[1.05] tracking-[-0.03em] text-[var(--text-primary)]">
      <SlideMarkdown text={slide.title} compact />
    </h1>
    {slide.lede ? (
      <div className="mt-10 max-w-[1100px] text-[40px] leading-[1.35] text-[var(--text-secondary)] [&_p]:my-0">
        <SlideMarkdown text={slide.lede} />
      </div>
    ) : null}
  </div>
);
