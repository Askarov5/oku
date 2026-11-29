import type { ReactElement } from "react";
import { BlockMath } from "@/components/slides/slide-math";
import { SlideMarkdown } from "@/components/slides/slide-markdown";
import type { StatementSlide } from "@/lib/slides";

export const StatementLayout = ({
  slide,
}: {
  slide: StatementSlide;
}): ReactElement => (
  <div className="flex h-full flex-col items-center justify-center px-[140px] text-center">
    {slide.sentence ? (
      <div className="max-w-[1400px] text-[64px] font-bold leading-[1.2] tracking-[-0.02em] text-[var(--text-primary)] [&_p]:my-0">
        <SlideMarkdown text={slide.sentence} />
      </div>
    ) : null}
    {slide.formula ? (
      <div
        className={`${slide.sentence ? "mt-14" : ""} rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-14 py-10`}
      >
        <BlockMath
          expr={slide.formula}
          className="text-[48px] text-[var(--text-primary)]"
        />
      </div>
    ) : null}
  </div>
);
