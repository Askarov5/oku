import type { ReactElement } from "react";
import { SlideMarkdown } from "@/components/slides/slide-markdown";
import type { DoNowSlide } from "@/lib/slides";

const formatSeconds = (seconds: number): string => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins <= 0) return `${secs}s`;
  if (secs === 0) return `${mins} min`;
  return `${mins} min ${secs}s`;
};

export const DoNowLayout = ({ slide }: { slide: DoNowSlide }): ReactElement => (
  <div className="flex h-full flex-col justify-center px-[140px] py-[100px]">
    <div className="mb-8 flex flex-wrap items-center gap-4">
      <p className="font-[family-name:var(--font-mono)] text-[28px] font-semibold tracking-wide text-[var(--accent-ink)]">
        Do now
      </p>
      {slide.timeSec ? (
        <p className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 font-[family-name:var(--font-mono)] text-[24px] font-semibold tabular-nums text-[var(--text-secondary)]">
          {formatSeconds(slide.timeSec)}
        </p>
      ) : null}
    </div>
    <h2 className="max-w-[1400px] text-[64px] font-bold leading-[1.15] tracking-[-0.02em] text-[var(--text-primary)]">
      <SlideMarkdown text={slide.prompt} compact />
    </h2>
  </div>
);
