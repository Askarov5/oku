"use client";

import {
  Button,
  ChevronDownIcon,
  ChevronUpIcon,
  TrashIcon,
  fieldClass,
} from "@oku/ui";
import dynamic from "next/dynamic";
import type { ChangeEvent, ReactElement } from "react";
import { useId, useRef, useState } from "react";
import { HelpMark } from "@/components/help-mark";
import {
  FullscreenIcon,
  PlusIcon,
  UploadIcon,
} from "@/components/lessons/lesson-icons";
import { QuizLaunchSurface } from "@/components/lessons/quiz-launch-surface";
import { SlidePrintPages, SlideStage } from "@/components/slides";
import type {
  LessonAccess,
  LessonSlide,
  QuizLeaderboardEntry,
  StudioFigure,
} from "@/lib/lesson-studio";
import {
  convertSlideLayout,
  createBlankSlide,
  SLIDE_LAYOUT_LABELS,
  SLIDE_LAYOUTS,
  slideLabel,
  slideLayoutLabel,
  type SlideLayout,
  type TeachingSlide,
} from "@/lib/slides";
import {
  slideItemsToMarkdown,
  slideMarkdownToItems,
} from "@/lib/slides/item-markdown";

const SlideRichText = dynamic(
  () =>
    import("@/components/slides/slide-rich-text").then(
      (mod) => mod.SlideRichText,
    ),
  { ssr: false },
);

interface LessonSlidesPanelProps {
  slides: LessonSlide[];
  lessonId: string;
  lessonTitle: string;
  shareCode: string;
  access: LessonAccess;
  figures?: StudioFigure[];
  hasQuiz?: boolean;
  leaderboard?: QuizLeaderboardEntry[];
  readOnly?: boolean;
  dirty?: boolean;
  saving?: boolean;
  justSaved?: boolean;
  selectedIndex?: number;
  onSelectedIndexChange?: (index: number) => void;
  onChangeSlides: (slides: LessonSlide[]) => void;
  onAccessChange?: (access: LessonAccess) => void;
  onSave?: () => void;
  onStartTeaching: (startIndex: number) => void;
}

const readImageDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Read failed"));
    reader.readAsDataURL(file);
  });

export const LessonSlidesPanel = ({
  slides,
  lessonId,
  lessonTitle,
  shareCode,
  access,
  figures = [],
  hasQuiz = false,
  leaderboard = [],
  readOnly = false,
  dirty = false,
  saving = false,
  justSaved = false,
  selectedIndex: controlledIndex,
  onSelectedIndexChange,
  onChangeSlides,
  onAccessChange,
  onSave,
  onStartTeaching,
}: LessonSlidesPanelProps): ReactElement => {
  const notesHintId = useId();
  const [uncontrolledIndex, setUncontrolledIndex] = useState(0);
  const [quizOpen, setQuizOpen] = useState(false);
  const selectedIndex =
    controlledIndex !== undefined ? controlledIndex : uncontrolledIndex;
  const setSelectedIndex = (index: number): void => {
    if (onSelectedIndexChange) onSelectedIndexChange(index);
    if (controlledIndex === undefined) setUncontrolledIndex(index);
  };
  const uploadRef = useRef<HTMLInputElement | null>(null);
  const canSave = Boolean(onSave) && !readOnly && dirty && !saving;
  const saveLabel = saving
    ? "Saving…"
    : justSaved && !dirty
      ? "Saved"
      : "Save slides";

  const safeIndex = Math.min(
    Math.max(0, selectedIndex),
    Math.max(0, slides.length - 1),
  );
  const activeSlide = slides[safeIndex] ?? null;

  const updateSlide = (next: TeachingSlide): void => {
    onChangeSlides(
      slides.map((slide, idx) =>
        idx === safeIndex ? { ...next, source: "teacher" } : slide,
      ),
    );
  };

  const patchActive = (patch: Partial<TeachingSlide>): void => {
    if (!activeSlide) return;
    updateSlide({ ...activeSlide, ...patch } as TeachingSlide);
  };

  const moveSlide = (direction: -1 | 1): void => {
    const target = safeIndex + direction;
    if (target < 0 || target >= slides.length) return;
    const next = [...slides];
    const [moved] = next.splice(safeIndex, 1);
    if (!moved) return;
    next.splice(target, 0, moved);
    onChangeSlides(next);
    setSelectedIndex(target);
  };

  const deleteSlide = (index: number): void => {
    if (slides.length <= 1) return;
    const next = slides.filter((_, idx) => idx !== index);
    onChangeSlides(next);
    setSelectedIndex(Math.min(index, next.length - 1));
  };

  const addBlankSlide = (): void => {
    const created = createBlankSlide("concept");
    const next = [...slides, created];
    onChangeSlides(next);
    setSelectedIndex(next.length - 1);
  };

  const uploadSlideFiles = async (
    event: ChangeEvent<HTMLInputElement>,
  ): Promise<void> => {
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0) return;

    const uploaded: TeachingSlide[] = [];
    for (const file of files) {
      if (!file.type.startsWith("image/")) continue;
      const form = new FormData();
      form.set("kind", "image");
      form.set("name", file.name);
      form.set("includeAsSlide", "false");
      form.set("useInAi", "false");
      form.set("file", file);
      try {
        const res = await fetch(`/api/lessons/${lessonId}/assets`, {
          method: "POST",
          body: form,
        });
        if (!res.ok) continue;
        const data = (await res.json()) as {
          lesson?: { attachments?: Array<{ url?: string | null; name: string }> };
          asset?: { url?: string | null; name?: string };
        };
        const asset =
          data.asset ??
          data.lesson?.attachments?.[data.lesson.attachments.length - 1];
        const imageUrl = asset?.url;
        if (!imageUrl) {
          // Fall back to an in-browser data URL if storage did not return a URL.
          const dataUrl = await readImageDataUrl(file);
          uploaded.push({
            id: `slide-up-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            layout: "figure",
            lessonNumber: 1,
            title: file.name.replace(/\.[^.]+$/, ""),
            imageUrl: dataUrl,
            caption: file.name,
            pageRef: null,
            speakerNotes: "Explain this uploaded visual before advancing.",
            source: "teacher",
          });
          continue;
        }
        uploaded.push({
          id: `slide-up-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          layout: "figure",
          lessonNumber: 1,
          title: file.name.replace(/\.[^.]+$/, ""),
          imageUrl,
          caption: file.name,
          pageRef: null,
          speakerNotes: "Explain this uploaded visual before advancing.",
          source: "teacher",
        });
      } catch {
        const dataUrl = await readImageDataUrl(file);
        uploaded.push({
          id: `slide-up-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          layout: "figure",
          lessonNumber: 1,
          title: file.name.replace(/\.[^.]+$/, ""),
          imageUrl: dataUrl,
          caption: file.name,
          pageRef: null,
          speakerNotes: "Explain this uploaded visual before advancing.",
          source: "teacher",
        });
      }
    }

    if (uploaded.length === 0) {
      event.target.value = "";
      return;
    }

    const next = [...slides, ...uploaded];
    onChangeSlides(next);
    setSelectedIndex(next.length - uploaded.length);
    event.target.value = "";
  };

  const changeLayout = (layout: SlideLayout): void => {
    if (!activeSlide || activeSlide.layout === layout) return;
    updateSlide(convertSlideLayout(activeSlide, layout));
  };

  const availableFigures = figures.filter(
    (fig): fig is StudioFigure & { url: string } => Boolean(fig.url),
  );

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
      <SlidePrintPages slides={slides} lessonTitle={lessonTitle} />

      <div className="order-2 rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] lg:order-1">
        {!readOnly ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] p-3">
            <input
              ref={uploadRef}
              type="file"
              multiple
              accept="image/*"
              onChange={(event) => void uploadSlideFiles(event)}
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
              onClick={addBlankSlide}
            >
              <PlusIcon />
            </Button>
          </div>
        ) : null}

        <ol className="flex snap-x snap-mandatory overflow-x-auto lg:block lg:max-h-[36rem] lg:snap-none lg:divide-y lg:divide-[var(--border-hairline)] lg:overflow-y-auto">
          {slides.map((slide, idx) => {
            const active = idx === safeIndex;
            return (
              <li
                key={slide.id}
                className="w-[min(12.5rem,72%)] shrink-0 snap-start border-r border-[var(--border-hairline)] last:border-r-0 lg:w-auto lg:border-r-0"
              >
                <button
                  type="button"
                  onClick={() => setSelectedIndex(idx)}
                  className={`flex min-h-11 w-full flex-col gap-2 px-3 py-3 text-left text-sm transition-colors ${
                    active
                      ? "bg-[var(--bg-hover)] font-semibold text-[var(--text-primary)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <div className="pointer-events-none overflow-hidden rounded-[var(--rounded-xs)] border border-[var(--border-hairline)]">
                    <SlideStage slide={slide} />
                  </div>
                  <span className="flex items-start gap-2">
                  <span className="w-5 shrink-0 font-[family-name:var(--font-mono)] text-xs tabular-nums">
                    {idx + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 block leading-snug">
                        {slideLabel(slide)}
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

      {activeSlide ? (
        <div className="order-1 grid gap-5 lg:order-2">
          <div className="overflow-hidden border border-[var(--border-hairline)] border-t-4 border-t-[var(--accent-primary)] bg-[var(--bg-surface)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-4 py-3 sm:px-5">
              <span className="font-[family-name:var(--font-mono)] text-xs tabular-nums text-[var(--text-secondary)]">
                Slide {safeIndex + 1} of {slides.length}
              </span>
              {!readOnly ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Move slide up"
                    disabled={safeIndex === 0}
                    onClick={() => moveSlide(-1)}
                  >
                    <ChevronUpIcon />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Move slide down"
                    disabled={safeIndex === slides.length - 1}
                    onClick={() => moveSlide(1)}
                  >
                    <ChevronDownIcon />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Delete slide"
                    disabled={slides.length <= 1}
                    onClick={() => deleteSlide(safeIndex)}
                  >
                    <TrashIcon />
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => window.print()}
                  >
                    Export PDF
                  </Button>
                  {hasQuiz ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setQuizOpen(true)}
                    >
                      Start quiz
                    </Button>
                  ) : null}
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onStartTeaching(safeIndex)}
                  >
                    <FullscreenIcon />
                    Present from here
                  </Button>
                </div>
              ) : null}
            </div>
            <SlideStage slide={activeSlide} />
          </div>

          {!readOnly ? (
            <div className="rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h4 className="text-sm font-semibold">
                  Edit slide &amp; speaker notes
                </h4>
                {onSave ? (
                  <Button
                    variant={dirty ? "primary" : "secondary"}
                    size="sm"
                    disabled={!canSave}
                    onClick={onSave}
                  >
                    {saveLabel}
                  </Button>
                ) : null}
              </div>

              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="slide-layout-select"
                    className="block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Layout
                  </label>
                  <select
                    id="slide-layout-select"
                    value={activeSlide.layout}
                    onChange={(event) =>
                      changeLayout(event.target.value as SlideLayout)
                    }
                    className={`${fieldClass} mt-1`}
                  >
                    {SLIDE_LAYOUTS.map((layout) => (
                      <option key={layout} value={layout}>
                        {SLIDE_LAYOUT_LABELS[layout]}
                      </option>
                    ))}
                  </select>
                </div>

                {"title" in activeSlide ? (
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                      {activeSlide.layout === "title" ? "Title" : "Slide heading"}
                    </label>
                    <SlideRichText
                      id="slide-title-input"
                      label={
                        activeSlide.layout === "title"
                          ? "Title"
                          : "Slide heading"
                      }
                      value={activeSlide.title}
                      compact
                      disabled={readOnly}
                      minHeightClassName="min-h-[2.5rem]"
                      onChange={(next) =>
                        patchActive({
                          title: next,
                        } as Partial<TeachingSlide>)
                      }
                    />
                  </div>
                ) : null}

                {activeSlide.layout === "title" ? (
                  <>
                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                        Kicker
                      </label>
                      <SlideRichText
                        label="Kicker"
                        value={activeSlide.kicker}
                        compact
                        disabled={readOnly}
                        minHeightClassName="min-h-[2.5rem]"
                        onChange={(next) =>
                          updateSlide({ ...activeSlide, kicker: next })
                        }
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                        Supporting line
                      </label>
                      <SlideRichText
                        label="Supporting line"
                        value={activeSlide.lede}
                        disabled={readOnly}
                        onChange={(next) =>
                          updateSlide({ ...activeSlide, lede: next })
                        }
                      />
                    </div>
                  </>
                ) : null}

                {activeSlide.layout === "concept" ? (
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                      Body
                    </label>
                    <SlideRichText
                      label="Key points"
                      value={slideItemsToMarkdown(activeSlide.points, "bullet")}
                      disabled={readOnly}
                      onChange={(next) =>
                        updateSlide({
                          ...activeSlide,
                          points: slideMarkdownToItems(next),
                        })
                      }
                    />
                  </div>
                ) : null}

                {activeSlide.layout === "steps" ? (
                  <>
                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                        Steps
                      </label>
                      <SlideRichText
                        label="Steps"
                        value={slideItemsToMarkdown(activeSlide.steps, "ordered")}
                        disabled={readOnly}
                        onChange={(next) =>
                          updateSlide({
                            ...activeSlide,
                            steps: slideMarkdownToItems(next),
                          })
                        }
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="slide-formula-input"
                        className="block text-xs font-medium text-[var(--text-secondary)]"
                      >
                        Formula (optional KaTeX)
                      </label>
                      <input
                        id="slide-formula-input"
                        type="text"
                        value={activeSlide.formula ?? ""}
                        disabled={readOnly}
                        onChange={(event) =>
                          updateSlide({
                            ...activeSlide,
                            formula: event.target.value || null,
                          })
                        }
                        className={`${fieldClass} mt-1`}
                      />
                    </div>
                  </>
                ) : null}

                {activeSlide.layout === "compare" ? (
                  <>
                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                        Left label
                      </label>
                      <SlideRichText
                        label="Left label"
                        value={activeSlide.left.label}
                        compact
                        disabled={readOnly}
                        minHeightClassName="min-h-[2.5rem]"
                        onChange={(next) =>
                          updateSlide({
                            ...activeSlide,
                            left: { ...activeSlide.left, label: next },
                          })
                        }
                      />
                      <label className="mb-1.5 mt-3 block text-xs font-medium text-[var(--text-secondary)]">
                        Left body
                      </label>
                      <SlideRichText
                        label="Left points"
                        value={slideItemsToMarkdown(
                          activeSlide.left.points,
                          "bullet",
                        )}
                        disabled={readOnly}
                        onChange={(next) =>
                          updateSlide({
                            ...activeSlide,
                            left: {
                              ...activeSlide.left,
                              points: slideMarkdownToItems(next),
                            },
                          })
                        }
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                        Right label
                      </label>
                      <SlideRichText
                        label="Right label"
                        value={activeSlide.right.label}
                        compact
                        disabled={readOnly}
                        minHeightClassName="min-h-[2.5rem]"
                        onChange={(next) =>
                          updateSlide({
                            ...activeSlide,
                            right: { ...activeSlide.right, label: next },
                          })
                        }
                      />
                      <label className="mb-1.5 mt-3 block text-xs font-medium text-[var(--text-secondary)]">
                        Right body
                      </label>
                      <SlideRichText
                        label="Right points"
                        value={slideItemsToMarkdown(
                          activeSlide.right.points,
                          "bullet",
                        )}
                        disabled={readOnly}
                        onChange={(next) =>
                          updateSlide({
                            ...activeSlide,
                            right: {
                              ...activeSlide.right,
                              points: slideMarkdownToItems(next),
                            },
                          })
                        }
                      />
                    </div>
                  </>
                ) : null}

                {activeSlide.layout === "statement" ? (
                  <>
                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                        Sentence
                      </label>
                      <SlideRichText
                        label="Sentence"
                        value={activeSlide.sentence ?? ""}
                        disabled={readOnly}
                        onChange={(next) =>
                          updateSlide({
                            ...activeSlide,
                            sentence: next || null,
                          })
                        }
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="slide-statement-formula"
                        className="block text-xs font-medium text-[var(--text-secondary)]"
                      >
                        Formula (optional)
                      </label>
                      <input
                        id="slide-statement-formula"
                        type="text"
                        value={activeSlide.formula ?? ""}
                        disabled={readOnly}
                        onChange={(event) =>
                          updateSlide({
                            ...activeSlide,
                            formula: event.target.value || null,
                          })
                        }
                        className={`${fieldClass} mt-1`}
                      />
                    </div>
                  </>
                ) : null}

                {activeSlide.layout === "figure" ? (
                  <>
                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                        Caption
                      </label>
                      <SlideRichText
                        label="Caption"
                        value={activeSlide.caption}
                        disabled={readOnly}
                        onChange={(next) =>
                          updateSlide({ ...activeSlide, caption: next })
                        }
                      />
                    </div>
                    {availableFigures.length > 0 ? (
                      <div className="sm:col-span-2">
                        <p className="text-xs font-medium text-[var(--text-secondary)]">
                          Textbook figures
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {availableFigures.map((fig) => (
                            <button
                              key={fig.id}
                              type="button"
                              onClick={() =>
                                updateSlide({
                                  ...activeSlide,
                                  imageUrl: fig.url,
                                  caption: fig.caption || activeSlide.caption,
                                })
                              }
                              className={`overflow-hidden rounded-[var(--rounded-xs)] border ${
                                activeSlide.imageUrl === fig.url
                                  ? "border-[var(--accent-primary)]"
                                  : "border-[var(--border-hairline)]"
                              }`}
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={fig.url}
                                alt={fig.caption}
                                className="h-20 w-28 object-cover"
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </>
                ) : null}

                {activeSlide.layout === "objectives" ? (
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                      Objectives
                    </label>
                    <SlideRichText
                      label="Objectives"
                      value={slideItemsToMarkdown(activeSlide.items, "ordered")}
                      disabled={readOnly}
                      onChange={(next) =>
                        updateSlide({
                          ...activeSlide,
                          items: slideMarkdownToItems(next),
                        })
                      }
                    />
                  </div>
                ) : null}

                {activeSlide.layout === "definition" ? (
                  <>
                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                        Term
                      </label>
                      <SlideRichText
                        label="Term"
                        value={activeSlide.term}
                        compact
                        disabled={readOnly}
                        minHeightClassName="min-h-[2.5rem]"
                        onChange={(next) =>
                          updateSlide({ ...activeSlide, term: next })
                        }
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                        Definition
                      </label>
                      <SlideRichText
                        label="Definition"
                        value={activeSlide.definition}
                        disabled={readOnly}
                        onChange={(next) =>
                          updateSlide({ ...activeSlide, definition: next })
                        }
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                        Example (optional)
                      </label>
                      <SlideRichText
                        label="Example"
                        value={activeSlide.example ?? ""}
                        disabled={readOnly}
                        onChange={(next) =>
                          updateSlide({
                            ...activeSlide,
                            example: next || null,
                          })
                        }
                      />
                    </div>
                  </>
                ) : null}

                {activeSlide.layout === "quote" ? (
                  <>
                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                        Quote
                      </label>
                      <SlideRichText
                        label="Quote"
                        value={activeSlide.quote}
                        disabled={readOnly}
                        onChange={(next) =>
                          updateSlide({ ...activeSlide, quote: next })
                        }
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="slide-attribution-input"
                        className="block text-xs font-medium text-[var(--text-secondary)]"
                      >
                        Attribution (optional)
                      </label>
                      <input
                        id="slide-attribution-input"
                        type="text"
                        value={activeSlide.attribution ?? ""}
                        disabled={readOnly}
                        onChange={(event) =>
                          updateSlide({
                            ...activeSlide,
                            attribution: event.target.value || null,
                          })
                        }
                        className={`${fieldClass} mt-1`}
                      />
                    </div>
                  </>
                ) : null}

                {activeSlide.layout === "timeline" ? (
                  <div className="sm:col-span-2 space-y-3">
                    <p className="text-xs font-medium text-[var(--text-secondary)]">
                      Timeline events
                    </p>
                    {activeSlide.events.map((event, index) => (
                      <div
                        key={`event-${index}`}
                        className="rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] p-3"
                      >
                        <input
                          type="text"
                          aria-label={`Event ${index + 1} label`}
                          value={event.label}
                          disabled={readOnly}
                          onChange={(change) => {
                            const events = [...activeSlide.events];
                            events[index] = {
                              ...event,
                              label: change.target.value,
                            };
                            updateSlide({ ...activeSlide, events });
                          }}
                          className={`${fieldClass} mb-2`}
                          placeholder="Label"
                        />
                        <SlideRichText
                          label={`Event ${index + 1} detail`}
                          value={event.detail}
                          disabled={readOnly}
                          onChange={(next) => {
                            const events = [...activeSlide.events];
                            events[index] = { ...event, detail: next };
                            updateSlide({ ...activeSlide, events });
                          }}
                        />
                      </div>
                    ))}
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={readOnly}
                      onClick={() =>
                        updateSlide({
                          ...activeSlide,
                          events: [
                            ...activeSlide.events,
                            {
                              label: String(activeSlide.events.length + 1),
                              detail: "",
                            },
                          ],
                        })
                      }
                    >
                      <PlusIcon />
                      Add event
                    </Button>
                  </div>
                ) : null}

                {activeSlide.layout === "prompt" ? (
                  <>
                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                        Discussion question
                      </label>
                      <SlideRichText
                        label="Discussion question"
                        value={activeSlide.question}
                        disabled={readOnly}
                        onChange={(next) =>
                          updateSlide({ ...activeSlide, question: next })
                        }
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                        Hint (optional)
                      </label>
                      <SlideRichText
                        label="Hint"
                        value={activeSlide.hint ?? ""}
                        disabled={readOnly}
                        onChange={(next) =>
                          updateSlide({
                            ...activeSlide,
                            hint: next || null,
                          })
                        }
                      />
                    </div>
                  </>
                ) : null}

                {activeSlide.layout === "do_now" ? (
                  <>
                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                        Warm-up prompt
                      </label>
                      <SlideRichText
                        label="Warm-up prompt"
                        value={activeSlide.prompt}
                        disabled={readOnly}
                        onChange={(next) =>
                          updateSlide({ ...activeSlide, prompt: next })
                        }
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="slide-timesec-input"
                        className="block text-xs font-medium text-[var(--text-secondary)]"
                      >
                        Time (seconds, optional)
                      </label>
                      <input
                        id="slide-timesec-input"
                        type="number"
                        min={0}
                        max={600}
                        value={activeSlide.timeSec ?? ""}
                        disabled={readOnly}
                        onChange={(event) => {
                          const value = event.target.value;
                          updateSlide({
                            ...activeSlide,
                            timeSec:
                              value.trim() === ""
                                ? null
                                : Math.max(
                                    0,
                                    Math.min(600, Number(value) || 0),
                                  ),
                          });
                        }}
                        className={`${fieldClass} mt-1`}
                      />
                    </div>
                  </>
                ) : null}

                <div className="sm:col-span-2">
                  <div className="mb-1.5 flex items-center gap-2">
                    <label className="text-xs font-medium text-[var(--text-secondary)]">
                      Speaker notes
                    </label>
                    <HelpMark
                      label="Speaker notes"
                      tooltipId={notesHintId}
                      align="start"
                    >
                      Shown to you while presenting. Students do not see them.
                    </HelpMark>
                  </div>
                  <SlideRichText
                    id="slide-notes-input"
                    label="Speaker notes"
                    value={activeSlide.speakerNotes}
                    disabled={readOnly}
                    onChange={(next) => patchActive({ speakerNotes: next })}
                  />
                </div>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {quizOpen && hasQuiz && !readOnly ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Student quiz"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[color-mix(in_oklab,var(--text-primary)_35%,transparent)] p-4"
        >
          <div className="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-lg">
            <QuizLaunchSurface
              lessonId={lessonId}
              shareCode={shareCode}
              access={access}
              initialLeaderboard={leaderboard}
              onAccessChange={onAccessChange}
              onClose={() => setQuizOpen(false)}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
};
