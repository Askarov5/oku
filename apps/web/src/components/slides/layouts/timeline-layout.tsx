import type { ReactElement } from "react";
import { SlideMarkdown } from "@/components/slides/slide-markdown";
import type { TimelineSlide } from "@/lib/slides";

export const TimelineLayout = ({
  slide,
}: {
  slide: TimelineSlide;
}): ReactElement => (
  <div className="flex h-full flex-col px-[110px] py-[90px]">
    <h2 className="text-[56px] font-bold leading-[1.1] tracking-[-0.02em] text-[var(--text-primary)]">
      <SlideMarkdown text={slide.title} compact />
    </h2>
    <ol className="mt-12 flex flex-1 flex-col justify-center gap-0">
      {slide.events.map((event, index) => (
        <li
          key={index}
          className="relative grid grid-cols-[120px_minmax(0,1fr)] gap-8 py-5"
        >
          {index < slide.events.length - 1 ? (
            <span
              aria-hidden
              className="absolute bottom-0 left-[28px] top-12 w-px bg-[var(--border-hairline)]"
            />
          ) : null}
          <span className="relative z-[1] font-[family-name:var(--font-mono)] text-[28px] font-semibold text-[var(--accent-ink)]">
            {event.label || String(index + 1)}
          </span>
          <span className="text-[36px] leading-[1.35] text-[var(--text-primary)] [&_p]:my-0">
            <SlideMarkdown text={event.detail} />
          </span>
        </li>
      ))}
    </ol>
  </div>
);
