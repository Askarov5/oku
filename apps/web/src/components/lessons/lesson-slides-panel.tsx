"use client";

import {
  Button,
  ChevronDownIcon,
  ChevronUpIcon,
  TrashIcon,
  fieldClass,
} from "@oku/ui";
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

const linesToList = (value: string): string[] =>
  value
    .split("\n")
    .map((line) => line.trimEnd())
    .filter((line, index, all) => line.length > 0 || index < all.length - 1);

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
      slides.map((slide, idx) => (idx === safeIndex ? next : slide)),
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
      const imageUrl = await readImageDataUrl(file);
      uploaded.push({
        id: `slide-up-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        layout: "figure",
        lessonNumber: 1,
        title: file.name.replace(/\.[^.]+$/, ""),
        imageUrl,
        caption: file.name,
        pageRef: null,
        speakerNotes: "Explain this uploaded visual before advancing.",
      });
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
                    <label
                      htmlFor="slide-title-input"
                      className="block text-xs font-medium text-[var(--text-secondary)]"
                    >
                      {activeSlide.layout === "title" ? "Title" : "Slide heading"}
                    </label>
                    <input
                      id="slide-title-input"
                      type="text"
                      value={activeSlide.title}
                      onChange={(event) =>
                        patchActive({ title: event.target.value } as Partial<TeachingSlide>)
                      }
                      className={`${fieldClass} mt-1`}
                    />
                  </div>
                ) : null}

                {activeSlide.layout === "title" ? (
                  <>
                    <div>
                      <label
                        htmlFor="slide-kicker-input"
                        className="block text-xs font-medium text-[var(--text-secondary)]"
                      >
                        Kicker
                      </label>
                      <input
                        id="slide-kicker-input"
                        type="text"
                        value={activeSlide.kicker}
                        onChange={(event) =>
                          updateSlide({
                            ...activeSlide,
                            kicker: event.target.value,
                          })
                        }
                        className={`${fieldClass} mt-1`}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="slide-lede-input"
                        className="block text-xs font-medium text-[var(--text-secondary)]"
                      >
                        Supporting line
                      </label>
                      <textarea
                        id="slide-lede-input"
                        rows={2}
                        value={activeSlide.lede}
                        onChange={(event) =>
                          updateSlide({
                            ...activeSlide,
                            lede: event.target.value,
                          })
                        }
                        className={`${fieldClass} mt-1 leading-6`}
                      />
                    </div>
                  </>
                ) : null}

                {activeSlide.layout === "concept" ? (
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="slide-points-input"
                      className="block text-xs font-medium text-[var(--text-secondary)]"
                    >
                      Key points (one per line)
                    </label>
                    <textarea
                      id="slide-points-input"
                      rows={Math.max(4, activeSlide.points.length + 1)}
                      value={activeSlide.points.join("\n")}
                      onChange={(event) =>
                        updateSlide({
                          ...activeSlide,
                          points: linesToList(event.target.value),
                        })
                      }
                      className={`${fieldClass} mt-1 leading-6`}
                    />
                  </div>
                ) : null}

                {activeSlide.layout === "steps" ? (
                  <>
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="slide-steps-input"
                        className="block text-xs font-medium text-[var(--text-secondary)]"
                      >
                        Steps (one per line)
                      </label>
                      <textarea
                        id="slide-steps-input"
                        rows={Math.max(4, activeSlide.steps.length + 1)}
                        value={activeSlide.steps.join("\n")}
                        onChange={(event) =>
                          updateSlide({
                            ...activeSlide,
                            steps: linesToList(event.target.value),
                          })
                        }
                        className={`${fieldClass} mt-1 leading-6`}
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
                    <div>
                      <label
                        htmlFor="slide-left-label"
                        className="block text-xs font-medium text-[var(--text-secondary)]"
                      >
                        Left label
                      </label>
                      <input
                        id="slide-left-label"
                        type="text"
                        value={activeSlide.left.label}
                        onChange={(event) =>
                          updateSlide({
                            ...activeSlide,
                            left: {
                              ...activeSlide.left,
                              label: event.target.value,
                            },
                          })
                        }
                        className={`${fieldClass} mt-1`}
                      />
                      <textarea
                        aria-label="Left points"
                        rows={4}
                        value={activeSlide.left.points.join("\n")}
                        onChange={(event) =>
                          updateSlide({
                            ...activeSlide,
                            left: {
                              ...activeSlide.left,
                              points: linesToList(event.target.value),
                            },
                          })
                        }
                        className={`${fieldClass} mt-2 leading-6`}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="slide-right-label"
                        className="block text-xs font-medium text-[var(--text-secondary)]"
                      >
                        Right label
                      </label>
                      <input
                        id="slide-right-label"
                        type="text"
                        value={activeSlide.right.label}
                        onChange={(event) =>
                          updateSlide({
                            ...activeSlide,
                            right: {
                              ...activeSlide.right,
                              label: event.target.value,
                            },
                          })
                        }
                        className={`${fieldClass} mt-1`}
                      />
                      <textarea
                        aria-label="Right points"
                        rows={4}
                        value={activeSlide.right.points.join("\n")}
                        onChange={(event) =>
                          updateSlide({
                            ...activeSlide,
                            right: {
                              ...activeSlide.right,
                              points: linesToList(event.target.value),
                            },
                          })
                        }
                        className={`${fieldClass} mt-2 leading-6`}
                      />
                    </div>
                  </>
                ) : null}

                {activeSlide.layout === "statement" ? (
                  <>
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="slide-sentence-input"
                        className="block text-xs font-medium text-[var(--text-secondary)]"
                      >
                        Sentence
                      </label>
                      <textarea
                        id="slide-sentence-input"
                        rows={3}
                        value={activeSlide.sentence ?? ""}
                        onChange={(event) =>
                          updateSlide({
                            ...activeSlide,
                            sentence: event.target.value || null,
                          })
                        }
                        className={`${fieldClass} mt-1 leading-6`}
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
                      <label
                        htmlFor="slide-caption-input"
                        className="block text-xs font-medium text-[var(--text-secondary)]"
                      >
                        Caption
                      </label>
                      <input
                        id="slide-caption-input"
                        type="text"
                        value={activeSlide.caption}
                        onChange={(event) =>
                          updateSlide({
                            ...activeSlide,
                            caption: event.target.value,
                          })
                        }
                        className={`${fieldClass} mt-1`}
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
                    <label
                      htmlFor="slide-objectives-input"
                      className="block text-xs font-medium text-[var(--text-secondary)]"
                    >
                      Objectives (one per line)
                    </label>
                    <textarea
                      id="slide-objectives-input"
                      rows={Math.max(4, activeSlide.items.length + 1)}
                      value={activeSlide.items.join("\n")}
                      onChange={(event) =>
                        updateSlide({
                          ...activeSlide,
                          items: linesToList(event.target.value),
                        })
                      }
                      className={`${fieldClass} mt-1 leading-6`}
                    />
                  </div>
                ) : null}

                {activeSlide.layout === "definition" ? (
                  <>
                    <div>
                      <label
                        htmlFor="slide-term-input"
                        className="block text-xs font-medium text-[var(--text-secondary)]"
                      >
                        Term
                      </label>
                      <input
                        id="slide-term-input"
                        type="text"
                        value={activeSlide.term}
                        onChange={(event) =>
                          updateSlide({
                            ...activeSlide,
                            term: event.target.value,
                          })
                        }
                        className={`${fieldClass} mt-1`}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="slide-definition-input"
                        className="block text-xs font-medium text-[var(--text-secondary)]"
                      >
                        Definition
                      </label>
                      <textarea
                        id="slide-definition-input"
                        rows={3}
                        value={activeSlide.definition}
                        onChange={(event) =>
                          updateSlide({
                            ...activeSlide,
                            definition: event.target.value,
                          })
                        }
                        className={`${fieldClass} mt-1 leading-6`}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="slide-example-input"
                        className="block text-xs font-medium text-[var(--text-secondary)]"
                      >
                        Example (optional)
                      </label>
                      <input
                        id="slide-example-input"
                        type="text"
                        value={activeSlide.example ?? ""}
                        onChange={(event) =>
                          updateSlide({
                            ...activeSlide,
                            example: event.target.value || null,
                          })
                        }
                        className={`${fieldClass} mt-1`}
                      />
                    </div>
                  </>
                ) : null}

                {activeSlide.layout === "quote" ? (
                  <>
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="slide-quote-input"
                        className="block text-xs font-medium text-[var(--text-secondary)]"
                      >
                        Quote
                      </label>
                      <textarea
                        id="slide-quote-input"
                        rows={3}
                        value={activeSlide.quote}
                        onChange={(event) =>
                          updateSlide({
                            ...activeSlide,
                            quote: event.target.value,
                          })
                        }
                        className={`${fieldClass} mt-1 leading-6`}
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
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="slide-timeline-input"
                      className="block text-xs font-medium text-[var(--text-secondary)]"
                    >
                      Events (label | detail, one per line)
                    </label>
                    <textarea
                      id="slide-timeline-input"
                      rows={Math.max(4, activeSlide.events.length + 1)}
                      value={activeSlide.events
                        .map((event) =>
                          event.label
                            ? `${event.label} | ${event.detail}`
                            : event.detail,
                        )
                        .join("\n")}
                      onChange={(event) =>
                        updateSlide({
                          ...activeSlide,
                          events: linesToList(event.target.value).map(
                            (line, index) => {
                              const pipe = line.indexOf("|");
                              if (pipe === -1) {
                                return {
                                  label: String(index + 1),
                                  detail: line.trim(),
                                };
                              }
                              return {
                                label: line.slice(0, pipe).trim(),
                                detail: line.slice(pipe + 1).trim(),
                              };
                            },
                          ),
                        })
                      }
                      className={`${fieldClass} mt-1 leading-6`}
                    />
                  </div>
                ) : null}

                {activeSlide.layout === "prompt" ? (
                  <>
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="slide-question-input"
                        className="block text-xs font-medium text-[var(--text-secondary)]"
                      >
                        Discussion question
                      </label>
                      <textarea
                        id="slide-question-input"
                        rows={3}
                        value={activeSlide.question}
                        onChange={(event) =>
                          updateSlide({
                            ...activeSlide,
                            question: event.target.value,
                          })
                        }
                        className={`${fieldClass} mt-1 leading-6`}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="slide-hint-input"
                        className="block text-xs font-medium text-[var(--text-secondary)]"
                      >
                        Hint (optional)
                      </label>
                      <input
                        id="slide-hint-input"
                        type="text"
                        value={activeSlide.hint ?? ""}
                        onChange={(event) =>
                          updateSlide({
                            ...activeSlide,
                            hint: event.target.value || null,
                          })
                        }
                        className={`${fieldClass} mt-1`}
                      />
                    </div>
                  </>
                ) : null}

                {activeSlide.layout === "do_now" ? (
                  <>
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="slide-donow-input"
                        className="block text-xs font-medium text-[var(--text-secondary)]"
                      >
                        Warm-up prompt
                      </label>
                      <textarea
                        id="slide-donow-input"
                        rows={3}
                        value={activeSlide.prompt}
                        onChange={(event) =>
                          updateSlide({
                            ...activeSlide,
                            prompt: event.target.value,
                          })
                        }
                        className={`${fieldClass} mt-1 leading-6`}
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
                        onChange={(event) => {
                          const value = event.target.value;
                          updateSlide({
                            ...activeSlide,
                            timeSec:
                              value.trim() === ""
                                ? null
                                : Math.max(0, Math.min(600, Number(value) || 0)),
                          });
                        }}
                        className={`${fieldClass} mt-1`}
                      />
                    </div>
                  </>
                ) : null}

                <div className="sm:col-span-2">
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="slide-notes-input"
                      className="text-xs font-medium text-[var(--text-secondary)]"
                    >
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
                  <textarea
                    id="slide-notes-input"
                    aria-describedby={notesHintId}
                    rows={4}
                    value={activeSlide.speakerNotes}
                    onChange={(event) =>
                      patchActive({ speakerNotes: event.target.value })
                    }
                    className={`${fieldClass} mt-1 leading-6`}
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
