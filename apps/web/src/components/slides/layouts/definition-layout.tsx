import type { ReactElement } from "react";
import { InlineMathText } from "@/components/slides/slide-math";
import type { DefinitionSlide } from "@/lib/slides";

export const DefinitionLayout = ({
  slide,
}: {
  slide: DefinitionSlide;
}): ReactElement => (
  <div className="flex h-full flex-col justify-center px-[140px] py-[100px]">
    <p className="mb-8 font-[family-name:var(--font-mono)] text-[28px] font-semibold tracking-wide text-[var(--accent-ink)]">
      Definition
    </p>
    <h2 className="max-w-[1400px] text-[80px] font-bold leading-[1.05] tracking-[-0.03em] text-[var(--text-primary)]">
      <InlineMathText text={slide.term} />
    </h2>
    <p className="mt-12 max-w-[1200px] text-[42px] leading-[1.35] text-[var(--text-primary)]">
      <InlineMathText text={slide.definition} />
    </p>
    {slide.example ? (
      <p className="mt-10 max-w-[1100px] text-[32px] leading-[1.4] text-[var(--text-secondary)]">
        <span className="font-[family-name:var(--font-mono)] text-[24px] font-semibold text-[var(--accent-ink)]">
          Example ·{" "}
        </span>
        <InlineMathText text={slide.example} />
      </p>
    ) : null}
  </div>
);
