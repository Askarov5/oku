import type { ReactElement } from "react";
import { BlockMath, InlineMathText } from "@/components/slides/slide-math";
import type { StepsSlide } from "@/lib/slides";

export const StepsLayout = ({ slide }: { slide: StepsSlide }): ReactElement => (
  <div className="flex h-full flex-col px-[120px] py-[90px]">
    <h2 className="max-w-[1500px] text-[64px] font-bold leading-[1.1] tracking-[-0.02em] text-[var(--text-primary)]">
      <InlineMathText text={slide.title} />
    </h2>
    <ol className="mt-12 flex-1 space-y-7">
      {slide.steps.map((step, index) => (
        <li key={index} className="flex items-baseline gap-6">
          <span className="w-14 shrink-0 font-[family-name:var(--font-mono)] text-[32px] font-semibold text-[var(--accent-ink)]">
            {index + 1}.
          </span>
          <span className="text-[36px] leading-[1.35] text-[var(--text-primary)]">
            <InlineMathText text={step} />
          </span>
        </li>
      ))}
    </ol>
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
