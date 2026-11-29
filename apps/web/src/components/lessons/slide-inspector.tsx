"use client";

import {
  Button,
  ChevronDownIcon,
  ChevronUpIcon,
  HelpMark,
  SaveButton,
  TrashIcon,
  fieldClass,
} from "@oku/ui";
import dynamic from "next/dynamic";
import type { ReactElement } from "react";
import { FullscreenIcon, PlusIcon } from "@/components/lessons/lesson-icons";
import { SlideStage } from "@/components/slides";
import type { MaterialPlayback } from "@/lib/materials";
import { MATERIAL_KIND_LABELS } from "@/lib/materials";
import type { StudioFigure } from "@/lib/lesson-studio";
import {
  SLIDE_LAYOUT_LABELS,
  SLIDE_LAYOUTS,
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

export interface SlideInspectorProps {
  activeSlide: TeachingSlide;
  safeIndex: number;
  slideCount: number;
  readOnly?: boolean;
  dirty?: boolean;
  saving?: boolean;
  justSaved?: boolean;
  hasQuiz?: boolean;
  notesHintId: string;
  availableFigures: Array<StudioFigure & { url: string }>;
  materials?: MaterialPlayback[];
  onUseLatest?: (materialId: string, version: number) => void;
  onMove: (direction: -1 | 1) => void;
  onDelete: () => void;
  onStartQuiz: () => void;
  onStartTeaching: () => void;
  onSave?: () => void;
  onChangeLayout: (layout: SlideLayout) => void;
  updateSlide: (next: TeachingSlide) => void;
  patchActive: (patch: Partial<TeachingSlide>) => void;
}

/** Stage preview, chrome actions, and the layout-specific edit form. */
export const SlideInspector = ({
  activeSlide,
  safeIndex,
  slideCount,
  readOnly = false,
  dirty = false,
  saving = false,
  justSaved = false,
  hasQuiz = false,
  notesHintId,
  availableFigures,
  materials = [],
  onUseLatest,
  onMove,
  onDelete,
  onStartQuiz,
  onStartTeaching,
  onSave,
  onChangeLayout,
  updateSlide,
  patchActive,
}: SlideInspectorProps): ReactElement => (
  <div className="order-1 grid gap-5 lg:order-2">
    <div className="overflow-hidden border border-[var(--border-hairline)] border-t-4 border-t-[var(--accent-primary)] bg-[var(--bg-surface)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-4 py-3 sm:px-5">
        <span className="font-[family-name:var(--font-mono)] text-xs tabular-nums text-[var(--text-secondary)]">
          Slide {safeIndex + 1} of {slideCount}
        </span>
        {!readOnly ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Move slide up"
              disabled={safeIndex === 0}
              onClick={() => onMove(-1)}
            >
              <ChevronUpIcon />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Move slide down"
              disabled={safeIndex === slideCount - 1}
              onClick={() => onMove(1)}
            >
              <ChevronDownIcon />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Delete slide"
              disabled={slideCount <= 1}
              onClick={onDelete}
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
                onClick={onStartQuiz}
              >
                Start quiz
              </Button>
            ) : null}
            <Button
              variant="secondary"
              size="sm"
              onClick={onStartTeaching}
            >
              <FullscreenIcon />
              Present from here
            </Button>
          </div>
        ) : null}
      </div>
      <SlideStage slide={activeSlide} live materials={materials} />
    </div>

    {!readOnly ? (
      <div className="rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h4 className="text-sm font-semibold">
            Edit slide &amp; speaker notes
          </h4>
          <SaveButton
            dirty={dirty}
            saving={saving}
            justSaved={justSaved}
            idleLabel="Save slides"
            readOnly={readOnly}
            onSave={onSave}
          />
        </div>

        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          {activeSlide.layout === "interactive" ? (
            <div className="sm:col-span-2">
              <p className="text-xs font-medium text-[var(--text-secondary)]">
                Material
              </p>
              <p className="mt-1 text-sm">
                {materials.find(
                  (item) =>
                    item.materialId === activeSlide.materialId &&
                    item.version === activeSlide.version,
                )?.name ?? "This material is no longer in the bank."}
              </p>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                {(() => {
                  const playback = materials.find(
                    (item) =>
                      item.materialId === activeSlide.materialId &&
                      item.version === activeSlide.version,
                  );
                  if (!playback) return null;
                  return `${MATERIAL_KIND_LABELS[playback.kind]}. ${playback.description}`;
                })()}
              </p>
              <label className="mt-3 grid gap-1 text-sm">
                Caption
                <input
                  value={activeSlide.caption ?? ""}
                  disabled={readOnly}
                  onChange={(event) =>
                    updateSlide({
                      ...activeSlide,
                      caption: event.target.value.trim() ? event.target.value : null,
                    })
                  }
                  className={fieldClass}
                />
              </label>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-sm">
                  Placement
                  <select
                    value={activeSlide.placement}
                    disabled={readOnly}
                    onChange={(event) =>
                      updateSlide({
                        ...activeSlide,
                        placement: event.target.value === "panel" ? "panel" : "full",
                      })
                    }
                    className={fieldClass}
                  >
                    <option value="full">Full slide</option>
                    <option value="panel">Beside the title</option>
                  </select>
                </label>
                {(() => {
                  const playback = materials.find(
                    (item) => item.materialId === activeSlide.materialId,
                  );
                  if (!playback || !onUseLatest || playback.latestVersion <= activeSlide.version) {
                    return null;
                  }
                  return (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="self-end"
                      onClick={() =>
                        onUseLatest(activeSlide.materialId, playback.latestVersion)
                      }
                    >
                      Use latest version
                    </Button>
                  );
                })()}
              </div>
            </div>
          ) : (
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
                onChangeLayout(event.target.value as SlideLayout)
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
          )}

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
);
