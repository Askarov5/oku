"use client";

import type { ReactElement } from "react";
import { SlideStage, SLIDE_HEIGHT, SLIDE_WIDTH } from "@/components/slides/slide-stage";
import type { MaterialPlayback } from "@/lib/materials";
import type { TeachingSlide } from "@/lib/slides";

interface SlidePrintPagesProps {
  slides: TeachingSlide[];
  lessonTitle: string;
  materials?: MaterialPlayback[];
}

/** Hidden until print; each stage is one 16:9 page. */
export const SlidePrintPages = ({
  slides,
  lessonTitle,
  materials = [],
}: SlidePrintPagesProps): ReactElement => (
  <div className="pointer-events-none fixed -left-[200vw] top-0 opacity-0 print:static print:left-auto print:block print:opacity-100">
    <style>{`
      @media print {
        @page { size: ${SLIDE_WIDTH}px ${SLIDE_HEIGHT}px; margin: 0; }
        body * { visibility: hidden !important; }
        .oku-slide-print, .oku-slide-print * { visibility: visible !important; }
        .oku-slide-print {
          position: absolute;
          left: 0;
          top: 0;
          width: 100%;
        }
        .oku-slide-print-page {
          page-break-after: always;
          break-after: page;
        }
        .oku-slide-print-page:last-child {
          page-break-after: auto;
          break-after: auto;
        }
      }
    `}</style>
    <div className="oku-slide-print" aria-hidden>
      <p className="sr-only">{lessonTitle}</p>
      {slides.map((slide) => (
        <div key={slide.id} className="oku-slide-print-page">
          <SlideStage slide={slide} fixed materials={materials} />
        </div>
      ))}
    </div>
  </div>
);
