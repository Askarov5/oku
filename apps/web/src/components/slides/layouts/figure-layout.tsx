import type { ReactElement } from "react";
import { SlideMarkdown } from "@/components/slides/slide-markdown";
import type { FigureSlide } from "@/lib/slides";

export const FigureLayout = ({ slide }: { slide: FigureSlide }): ReactElement => (
  <div className="grid h-full grid-cols-2 gap-0">
    <div className="flex flex-col justify-center px-[100px] py-[90px]">
      <h2 className="text-[56px] font-bold leading-[1.15] tracking-[-0.02em] text-[var(--text-primary)]">
        <SlideMarkdown text={slide.title} compact />
      </h2>
      {slide.caption ? (
        <div className="mt-10 text-[32px] leading-[1.4] text-[var(--text-secondary)] [&_p]:my-0">
          <SlideMarkdown text={slide.caption} />
        </div>
      ) : null}
    </div>
    <div className="flex items-center justify-center border-l border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-[60px]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={slide.imageUrl}
        alt={slide.caption || slide.title}
        className="max-h-full max-w-full object-contain"
      />
    </div>
  </div>
);
