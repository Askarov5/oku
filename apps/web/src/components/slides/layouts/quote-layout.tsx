import type { ReactElement } from "react";
import { InlineMathText } from "@/components/slides/slide-math";
import type { QuoteSlide } from "@/lib/slides";

export const QuoteLayout = ({ slide }: { slide: QuoteSlide }): ReactElement => (
  <div className="flex h-full flex-col items-center justify-center px-[160px] text-center">
    <p className="max-w-[1400px] text-[56px] font-bold leading-[1.25] tracking-[-0.02em] text-[var(--text-primary)]">
      “<InlineMathText text={slide.quote} />”
    </p>
    {slide.attribution ? (
      <p className="mt-12 font-[family-name:var(--font-mono)] text-[28px] font-semibold text-[var(--accent-ink)]">
        — {slide.attribution}
      </p>
    ) : null}
  </div>
);
