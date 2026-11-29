"use client";

import { Button } from "@oku/ui";
import type { ChangeEvent, ReactElement, RefObject } from "react";
import {
  PlusIcon,
  UploadIcon,
} from "@/components/lessons/lesson-icons";
import { SlideStage } from "@/components/slides";
import type { MaterialPlayback } from "@/lib/materials";
import type { LessonSlide } from "@/lib/lesson-studio";
import { slideLabel, slideLayoutLabel } from "@/lib/slides";

export interface SlideFilmstripProps {
  slides: LessonSlide[];
  selectedIndex: number;
  readOnly?: boolean;
  uploadRef: RefObject<HTMLInputElement | null>;
  onSelect: (index: number) => void;
  onUpload: (event: ChangeEvent<HTMLInputElement>) => void;
  onAddBlank: () => void;
  onAddMaterial?: () => void;
  materials?: MaterialPlayback[];
}

/** Ordered slide thumbnails with optional upload and add controls. */
export const SlideFilmstrip = ({
  slides,
  selectedIndex,
  readOnly = false,
  uploadRef,
  onSelect,
  onUpload,
  onAddBlank,
  onAddMaterial,
  materials = [],
}: SlideFilmstripProps): ReactElement => (
  <div className="order-2 rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] lg:order-1">
    {!readOnly ? (
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] p-3">
        <input
          ref={uploadRef}
          type="file"
          multiple
          accept="image/*"
          onChange={onUpload}
          className="sr-only"
        />
        <Button
          variant="secondary"
          size="sm"
          className="flex-1"
          onClick={() => uploadRef.current?.click()}
        >
          <UploadIcon />
          Upload image
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Add blank slide"
          title="Add blank slide"
          onClick={onAddBlank}
        >
          <PlusIcon />
        </Button>
        {onAddMaterial ? (
          <Button variant="secondary" size="sm" onClick={onAddMaterial}>
            Add material
          </Button>
        ) : null}
      </div>
    ) : null}

    <ol className="flex snap-x snap-mandatory overflow-x-auto lg:block lg:max-h-[36rem] lg:snap-none lg:divide-y lg:divide-[var(--border-hairline)] lg:overflow-y-auto">
      {slides.map((slide, idx) => {
        const active = idx === selectedIndex;
        return (
          <li
            key={slide.id}
            className="w-[min(12.5rem,72%)] shrink-0 snap-start border-r border-[var(--border-hairline)] last:border-r-0 lg:w-auto lg:border-r-0"
          >
            <button
              type="button"
              onClick={() => onSelect(idx)}
              className={`flex min-h-11 w-full flex-col gap-2 px-3 py-3 text-left text-sm transition-colors ${
                active
                  ? "bg-[var(--bg-hover)] font-semibold text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              }`}
            >
              <div className="pointer-events-none overflow-hidden rounded-[var(--rounded-xs)] border border-[var(--border-hairline)]">
                <SlideStage slide={slide} materials={materials} />
              </div>
              <span className="flex items-start gap-2">
                <span className="w-5 shrink-0 font-[family-name:var(--font-mono)] text-xs tabular-nums">
                  {idx + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 block leading-snug">
                    {slide.layout === "interactive" && !slide.title.trim()
                      ? materials.find(
                          (item) =>
                            item.materialId === slide.materialId &&
                            item.version === slide.version,
                        )?.name ?? slideLabel(slide)
                      : slideLabel(slide)}
                  </span>
                  <span className="mt-1 block font-[family-name:var(--font-mono)] text-xs text-[var(--text-secondary)]">
                    {slideLayoutLabel(slide.layout)}
                  </span>
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  </div>
);
