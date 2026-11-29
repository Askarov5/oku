"use client";

import type { ReactElement } from "react";
import { useEffect, useRef, useState } from "react";
import { CompareLayout } from "@/components/slides/layouts/compare-layout";
import { ConceptLayout } from "@/components/slides/layouts/concept-layout";
import { DefinitionLayout } from "@/components/slides/layouts/definition-layout";
import { DoNowLayout } from "@/components/slides/layouts/do-now-layout";
import { FigureLayout } from "@/components/slides/layouts/figure-layout";
import { ObjectivesLayout } from "@/components/slides/layouts/objectives-layout";
import { PromptLayout } from "@/components/slides/layouts/prompt-layout";
import { QuoteLayout } from "@/components/slides/layouts/quote-layout";
import { StatementLayout } from "@/components/slides/layouts/statement-layout";
import { StepsLayout } from "@/components/slides/layouts/steps-layout";
import { TimelineLayout } from "@/components/slides/layouts/timeline-layout";
import { TitleLayout } from "@/components/slides/layouts/title-layout";
import { MaterialFrame } from "@/components/materials/material-frame";
import type { MaterialPlayback } from "@/lib/materials";
import { SlideMarkdown } from "@/components/slides/slide-markdown";
import type { TeachingSlide } from "@/lib/slides";

export const SLIDE_WIDTH = 1920;
export const SLIDE_HEIGHT = 1080;

interface SlideStageProps {
  slide: TeachingSlide;
  className?: string;
  /** When true, skip ResizeObserver and fill the parent 1:1 (print pages). */
  fixed?: boolean;
  /** Mount the material iframe. Thumbnails and print stay on the poster. */
  live?: boolean;
  materials?: MaterialPlayback[];
}

const playbackFor = (
  slide: TeachingSlide,
  materials: MaterialPlayback[],
): MaterialPlayback | undefined => {
  if (slide.layout !== "interactive") return undefined;
  return materials.find(
    (item) => item.materialId === slide.materialId && item.version === slide.version,
  );
};

const InteractiveLayout = ({
  slide,
  playback,
  live,
}: {
  slide: Extract<TeachingSlide, { layout: "interactive" }>;
  playback?: MaterialPlayback;
  live: boolean;
}): ReactElement => {
  const label = slide.title.trim() || playback?.name || "Material";
  if (slide.placement === "panel") {
    return (
      <div className="grid h-full grid-cols-2 gap-0">
        <div className="flex flex-col justify-center px-[100px] py-[90px]">
          <h2 className="text-[56px] font-bold leading-[1.15] tracking-[-0.02em] text-[var(--text-primary)]">
            <SlideMarkdown text={label} compact />
          </h2>
          {slide.caption ? (
            <div className="mt-10 text-[32px] leading-[1.4] text-[var(--text-secondary)] [&_p]:my-0">
              <SlideMarkdown text={slide.caption} />
            </div>
          ) : null}
        </div>
        <div className="flex items-center justify-center border-l border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-[60px]">
          <MaterialFrame slide={slide} playback={playback} live={live} />
        </div>
      </div>
    );
  }
  return (
    <div className="h-full w-full">
      <MaterialFrame slide={slide} playback={playback} live={live} />
    </div>
  );
};

const SlideBody = ({
  slide,
  live,
  materials,
}: {
  slide: TeachingSlide;
  live: boolean;
  materials: MaterialPlayback[];
}): ReactElement => {
  switch (slide.layout) {
    case "title":
      return <TitleLayout slide={slide} />;
    case "concept":
      return <ConceptLayout slide={slide} />;
    case "steps":
      return <StepsLayout slide={slide} />;
    case "compare":
      return <CompareLayout slide={slide} />;
    case "statement":
      return <StatementLayout slide={slide} />;
    case "figure":
      return <FigureLayout slide={slide} />;
    case "objectives":
      return <ObjectivesLayout slide={slide} />;
    case "definition":
      return <DefinitionLayout slide={slide} />;
    case "quote":
      return <QuoteLayout slide={slide} />;
    case "timeline":
      return <TimelineLayout slide={slide} />;
    case "prompt":
      return <PromptLayout slide={slide} />;
    case "do_now":
      return <DoNowLayout slide={slide} />;
    case "interactive":
      return (
        <InteractiveLayout
          slide={slide}
          playback={playbackFor(slide, materials)}
          live={live}
        />
      );
  }
};

/** Fixed 1920×1080 teaching slide, scaled to fit its box. */
export const SlideStage = ({
  slide,
  className = "",
  fixed = false,
  live = false,
  materials = [],
}: SlideStageProps): ReactElement => {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    if (fixed) return undefined;
    const frame = frameRef.current;
    if (!frame) return undefined;

    const update = (): void => {
      const width = frame.clientWidth;
      const height = frame.clientHeight;
      if (width <= 0 || height <= 0) return;
      setScale(Math.min(width / SLIDE_WIDTH, height / SLIDE_HEIGHT));
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(frame);
    return () => observer.disconnect();
  }, [fixed]);

  if (fixed) {
    return (
      <div
        className={`relative overflow-hidden bg-[var(--bg-surface)] text-[var(--text-primary)] ${className}`}
        style={{ width: SLIDE_WIDTH, height: SLIDE_HEIGHT }}
      >
        <SlideBody slide={slide} live={live} materials={materials} />
      </div>
    );
  }

  return (
    <div
      ref={frameRef}
      className={`relative w-full overflow-hidden bg-[var(--bg-surface)] ${className}`}
      style={{ aspectRatio: `${SLIDE_WIDTH} / ${SLIDE_HEIGHT}` }}
    >
      <div
        className="absolute left-1/2 top-1/2 origin-center overflow-hidden bg-[var(--bg-surface)] text-[var(--text-primary)]"
        style={{
          width: SLIDE_WIDTH,
          height: SLIDE_HEIGHT,
          transform: `translate(-50%, -50%) scale(${scale})`,
        }}
      >
        <SlideBody slide={slide} live={live} materials={materials} />
      </div>
    </div>
  );
};
