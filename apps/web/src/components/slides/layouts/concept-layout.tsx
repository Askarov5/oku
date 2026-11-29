import type { ReactElement } from "react";
import { InlineMathText } from "@/components/slides/slide-math";
import type { ConceptSlide } from "@/lib/slides";

export const ConceptLayout = ({
  slide,
}: {
  slide: ConceptSlide;
}): ReactElement => (
  <div className="flex h-full flex-col justify-center px-[120px] py-[100px]">
    <h2 className="max-w-[1500px] text-[72px] font-bold leading-[1.1] tracking-[-0.02em] text-[var(--text-primary)]">
      <InlineMathText text={slide.title} />
    </h2>
    <ul className="mt-14 max-w-[1300px] space-y-8">
      {slide.points.map((point, index) => (
        <li key={index} className="flex items-baseline gap-6">
          <span className="w-12 shrink-0 font-[family-name:var(--font-mono)] text-[28px] font-semibold text-[var(--accent-ink)]">
            {index + 1}.
          </span>
          <span className="text-[40px] leading-[1.35] text-[var(--text-primary)]">
            <InlineMathText text={point} />
          </span>
        </li>
      ))}
    </ul>
  </div>
);
