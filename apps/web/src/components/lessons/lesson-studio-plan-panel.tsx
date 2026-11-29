"use client";

import {
  Button,
  ChevronDownIcon,
  ChevronUpIcon,
  TrashIcon,
  fieldClass,
} from "@oku/ui";
import type { ReactElement } from "react";
import { useEffect, useRef, useState } from "react";
import { HelpMark } from "@/components/help-mark";
import { PlusIcon } from "@/components/lessons/lesson-icons";
import { SegmentedTabs } from "@/components/segmented-tabs";
import type { LessonPlanBlock, LessonWorkspace } from "@/lib/lesson-studio";

interface GrowingFieldProps {
  id?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  className: string;
}

const GrowingField = ({
  id,
  label,
  value,
  onChange,
  className,
}: GrowingFieldProps): ReactElement => {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const fit = (): void => {
      node.style.height = "0px";
      node.style.height = `${node.scrollHeight}px`;
    };
    fit();
    let width = node.clientWidth;
    const observer = new ResizeObserver(() => {
      if (node.clientWidth === width) return;
      width = node.clientWidth;
      fit();
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [value]);

  return (
    <textarea
      ref={ref}
      id={id}
      rows={1}
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={className}
    />
  );
};

interface LessonStudioPlanPanelProps {
  workspace: LessonWorkspace;
  readOnly?: boolean;
  onUpdatePlanBlock: (blockId: string, patch: Partial<LessonPlanBlock>) => void;
  onReplacePlanBlocks: (blocks: LessonPlanBlock[]) => void;
}

/** Editable plan sections inside Teaching Studio. */
export const LessonStudioPlanPanel = ({
  workspace,
  readOnly = false,
  onUpdatePlanBlock,
  onReplacePlanBlocks,
}: LessonStudioPlanPanelProps): ReactElement => {
  const [activeLessonTab, setActiveLessonTab] = useState(1);

  const lessonNumbers = Array.from(
    new Set(workspace.planBlocks.map((block) => block.lessonNumber)),
  ).sort((a, b) => a - b);

  const safeTab = lessonNumbers.includes(activeLessonTab)
    ? activeLessonTab
    : (lessonNumbers[0] ?? 1);

  const visibleBlocks = workspace.planBlocks.filter(
    (block) => block.lessonNumber === safeTab,
  );

  const moveBlock = (blockId: string, direction: -1 | 1): void => {
    const indexes = workspace.planBlocks
      .map((block, index) => ({ block, index }))
      .filter(({ block }) => block.lessonNumber === safeTab);
    const position = indexes.findIndex(({ block }) => block.id === blockId);
    if (position < 0) return;
    const swapWith = position + direction;
    if (swapWith < 0 || swapWith >= indexes.length) return;

    const next = [...workspace.planBlocks];
    const from = indexes[position]!.index;
    const to = indexes[swapWith]!.index;
    const tmp = next[from]!;
    next[from] = next[to]!;
    next[to] = tmp;
    onReplacePlanBlocks(next);
  };

  const deleteBlock = (blockId: string): void => {
    if (visibleBlocks.length <= 1) return;
    onReplacePlanBlocks(
      workspace.planBlocks.filter((block) => block.id !== blockId),
    );
  };

  const addBlock = (): void => {
    const created: LessonPlanBlock = {
      id: `plan-${safeTab}-${Date.now()}`,
      lessonNumber: safeTab,
      title: "New section",
      minutes: 5,
      pageRef: workspace.pageRangeLabel || null,
      explanation: "Describe what happens in this section of the lesson.",
      teacherNote: "Add a classroom cue for yourself.",
    };
    const lastInLesson = [...workspace.planBlocks]
      .map((block, index) => ({ block, index }))
      .filter(({ block }) => block.lessonNumber === safeTab)
      .at(-1);
    const next = [...workspace.planBlocks];
    const insertAt = lastInLesson ? lastInLesson.index + 1 : next.length;
    next.splice(insertAt, 0, created);
    onReplacePlanBlocks(next);
  };

  if (readOnly) {
    return (
      <ol className="divide-y divide-[var(--border-hairline)] rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        {workspace.planBlocks.map((block, idx) => (
          <li key={block.id} className="p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-base font-semibold">
                {idx + 1}. {block.title}
              </h3>
              <span className="font-[family-name:var(--font-mono)] text-xs tabular-nums text-[var(--text-secondary)]">
                {block.minutes} min
              </span>
            </div>
            <p className="mt-2 max-w-[65ch] text-sm leading-6">
              {block.explanation}
            </p>
            <p className="mt-2 text-xs text-[var(--text-secondary)]">
              <span className="font-semibold text-[var(--text-primary)]">
                Classroom cue:{" "}
              </span>
              {block.teacherNote}
            </p>
          </li>
        ))}
      </ol>
    );
  }

  return (
    <div>
      {lessonNumbers.length > 1 ? (
        <SegmentedTabs
          ariaLabel="Lesson parts"
          className="-mx-4 mb-5 overflow-x-auto border-b border-[var(--border-hairline)] px-4 pb-3 sm:mx-0 sm:flex-wrap sm:px-0"
          items={lessonNumbers.map((num) => ({
            id: String(num),
            label: `Lesson ${num} of ${lessonNumbers.length}`,
          }))}
          value={String(safeTab)}
          onChange={(id) => setActiveLessonTab(Number(id))}
        />
      ) : null}

      <ol className="rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        {visibleBlocks.map((block, idx) => {
          const lineEstimate = Math.max(
            4,
            Math.ceil(block.explanation.length / 64),
          );
          return (
            <li
              key={block.id}
              className={
                idx > 0
                  ? "border-t border-[var(--border-hairline)] p-5"
                  : "p-5"
              }
            >
              <div className="flex flex-col gap-2 2xl:flex-row 2xl:items-center 2xl:justify-between">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="w-6 shrink-0 font-[family-name:var(--font-mono)] text-xs font-semibold tabular-nums text-[var(--text-secondary)]">
                    {idx + 1}.
                  </span>
                  <GrowingField
                    label={`Section ${idx + 1} title`}
                    value={block.title}
                    onChange={(next) =>
                      onUpdatePlanBlock(block.id, { title: next })
                    }
                    className={`${fieldClass} min-w-0 resize-none overflow-hidden font-semibold leading-5`}
                  />
                </div>

                <div className="flex items-center gap-2 pl-9 2xl:shrink-0 2xl:pl-0">
                  <label className="inline-flex items-center gap-2 font-[family-name:var(--font-mono)] text-sm text-[var(--text-secondary)]">
                    <input
                      type="number"
                      min={1}
                      max={90}
                      aria-label={`Minutes for section ${idx + 1}`}
                      value={block.minutes}
                      onChange={(event) =>
                        onUpdatePlanBlock(block.id, {
                          minutes: Math.max(
                            1,
                            Number(event.target.value) || 1,
                          ),
                        })
                      }
                      className="w-16 rounded-[var(--rounded-xs)] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 py-2 text-right font-[family-name:var(--font-mono)] text-sm tabular-nums text-[var(--text-primary)] coarse:min-h-[44px]"
                    />
                    <span>min</span>
                  </label>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="px-2 coarse:min-h-11 coarse:min-w-11"
                    aria-label="Move section up"
                    disabled={idx === 0}
                    onClick={() => moveBlock(block.id, -1)}
                  >
                    <ChevronUpIcon />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="px-2 coarse:min-h-11 coarse:min-w-11"
                    aria-label="Move section down"
                    disabled={idx >= visibleBlocks.length - 1}
                    onClick={() => moveBlock(block.id, 1)}
                  >
                    <ChevronDownIcon />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="px-2 coarse:min-h-11 coarse:min-w-11"
                    aria-label="Delete section"
                    disabled={visibleBlocks.length <= 1}
                    onClick={() => deleteBlock(block.id)}
                  >
                    <TrashIcon />
                  </Button>
                </div>
              </div>

              <div className="mt-3">
                <label htmlFor={`studio-exp-${block.id}`} className="sr-only">
                  Teaching explanation
                </label>
                <textarea
                  id={`studio-exp-${block.id}`}
                  rows={lineEstimate}
                  value={block.explanation}
                  onChange={(event) =>
                    onUpdatePlanBlock(block.id, {
                      explanation: event.target.value,
                    })
                  }
                  className={`${fieldClass} leading-6`}
                />
              </div>

              <div className="mt-3">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor={`studio-note-${block.id}`}
                    className="text-sm font-semibold text-[var(--text-secondary)]"
                  >
                    Classroom cue
                  </label>
                  <HelpMark
                    label="Classroom cue"
                    tooltipId={`studio-cue-${block.id}`}
                    align="start"
                  >
                    A reminder only you see while teaching. Students do not see
                    it on the slides.
                  </HelpMark>
                </div>
                <textarea
                  id={`studio-note-${block.id}`}
                  rows={2}
                  aria-describedby={`studio-cue-${block.id}`}
                  value={block.teacherNote}
                  onChange={(event) =>
                    onUpdatePlanBlock(block.id, {
                      teacherNote: event.target.value,
                    })
                  }
                  className={`${fieldClass} mt-2 text-sm leading-5`}
                />
              </div>
            </li>
          );
        })}
      </ol>

      <div className="mt-3">
        <Button variant="secondary" size="sm" onClick={addBlock}>
          <PlusIcon />
          Add section
        </Button>
      </div>
    </div>
  );
};
