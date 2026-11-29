import type { ReactElement } from "react";
import { InlineMathText } from "@/components/slides/slide-math";
import type { TitleSlide } from "@/lib/slides";

export const TitleLayout = ({ slide }: { slide: TitleSlide }): ReactElement => (
  <div className="flex h-full flex-col justify-center px-[120px] py-[100px]">
    {slide.kicker ? (
      <p className="mb-8 font-[family-name:var(--font-mono)] text-[28px] font-semibold tracking-wide text-[var(--accent-ink)]">
        {slide.kicker}
      </p>
    ) : null}
    <h1 className="max-w-[1400px] text-[92px] font-bold leading-[1.05] tracking-[-0.03em] text-[var(--text-primary)]">
      <InlineMathText text={slide.title} />
    </h1>
    {slide.lede ? (
      <p className="mt-10 max-w-[1100px] text-[40px] leading-[1.35] text-[var(--text-secondary)]">
        <InlineMathText text={slide.lede} />
      </p>
    ) : null}
  </div>
);
