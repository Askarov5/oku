import type { ReactElement } from "react";
import { SlideMarkdown } from "@/components/slides/slide-markdown";
import type { QuoteSlide } from "@/lib/slides";

export const QuoteLayout = ({ slide }: { slide: QuoteSlide }): ReactElement => (
  <div className="flex h-full flex-col items-center justify-center px-[160px] text-center">
    <div className="max-w-[1400px] text-[56px] font-bold leading-[1.25] tracking-[-0.02em] text-[var(--text-primary)] [&_p]:my-0">
      “
      <SlideMarkdown text={slide.quote} />
      ”
    </div>
    {slide.attribution ? (
      <p className="mt-12 font-[family-name:var(--font-mono)] text-[28px] font-semibold text-[var(--accent-ink)]">
        — {slide.attribution}
      </p>
    ) : null}
  </div>
);
