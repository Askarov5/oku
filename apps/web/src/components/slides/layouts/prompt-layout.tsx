import type { ReactElement } from "react";
import { SlideMarkdown } from "@/components/slides/slide-markdown";
import type { PromptSlide } from "@/lib/slides";

export const PromptLayout = ({
  slide,
}: {
  slide: PromptSlide;
}): ReactElement => (
  <div className="flex h-full flex-col justify-center px-[140px] py-[100px]">
    <p className="mb-8 font-[family-name:var(--font-mono)] text-[28px] font-semibold tracking-wide text-[var(--accent-ink)]">
      Discuss
    </p>
    <h2 className="max-w-[1400px] text-[64px] font-bold leading-[1.15] tracking-[-0.02em] text-[var(--text-primary)]">
      <SlideMarkdown text={slide.question} compact />
    </h2>
    {slide.hint ? (
      <div className="mt-12 max-w-[1100px] text-[32px] leading-[1.4] text-[var(--text-secondary)] [&_p]:my-0">
        <SlideMarkdown text={slide.hint} />
      </div>
    ) : null}
  </div>
);
