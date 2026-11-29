import type { ReactElement } from "react";
import { InlineMathText } from "@/components/slides/slide-math";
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
      <InlineMathText text={slide.title} />
    </h2>
    <ul className="mt-14 max-w-[1300px] space-y-8">
      {slide.items.map((item, index) => (
        <li key={index} className="flex items-baseline gap-6">
          <span className="w-12 shrink-0 font-[family-name:var(--font-mono)] text-[28px] font-semibold text-[var(--accent-ink)]">
            {index + 1}.
          </span>
          <span className="text-[40px] leading-[1.35] text-[var(--text-primary)]">
            <InlineMathText text={item} />
          </span>
        </li>
      ))}
    </ul>
  </div>
);
