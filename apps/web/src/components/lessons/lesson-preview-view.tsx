"use client";

import { Button, HelpMark } from "@oku/ui";
import Link from "next/link";
import type { ReactElement, ReactNode } from "react";
import { useId, useState } from "react";
import { ShapeMark } from "@/components/quiz/shape-mark";
import { SlideStage } from "@/components/slides";
import type { LessonWorkspace } from "@/lib/lesson-studio";
import { slideLabel } from "@/lib/slides";

interface LessonPreviewViewProps {
  workspace: LessonWorkspace;
  onBackToPlan: () => void;
  onOpenStudio: () => void;
  toolbar?: ReactNode;
}

export const LessonPreviewView = ({
  workspace,
  onBackToPlan,
  onOpenStudio,
  toolbar,
}: LessonPreviewViewProps): ReactElement => {
  const previewHintId = useId();
  const [slideIndex, setSlideIndex] = useState(0);
  const slides = workspace.slides ?? [];
  const questions = workspace.questions ?? [];
  const homework = workspace.homework ?? [];
  const safeIndex = Math.min(
    Math.max(0, slideIndex),
    Math.max(0, slides.length - 1),
  );
  const activeSlide = slides[safeIndex] ?? null;
  const sharePath = `/play/${workspace.shareCode}`;

  return (
    <div className="grid gap-8">
      <header className="border-b border-[var(--border-hairline)] pb-4">
        <button
          type="button"
          onClick={onBackToPlan}
          className="inline-flex min-h-11 items-center text-sm text-[var(--text-secondary)] hover:text-[var(--accent-ink)]"
        >
          Back to plan
        </button>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 sm:flex-1">
            <div className="flex items-center gap-2">
              <h2 className="text-balance text-2xl font-bold tracking-[-0.02em] sm:text-3xl">
                {workspace.title}
              </h2>
              <HelpMark label="Preview" tooltipId={previewHintId} align="start">
                Check the slides, quiz, and homework here. Teaching studio is
                where you edit them and present.
              </HelpMark>
            </div>
            <p className="mt-2 font-[family-name:var(--font-mono)] text-xs tabular-nums text-[var(--text-secondary)]">
              {slides.length} slides · {questions.length} questions ·{" "}
              {homework.length} homework
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:max-w-xl sm:justify-end">
            {toolbar}
            <Button size="sm" onClick={onOpenStudio}>
              Open teaching studio
            </Button>
          </div>
        </div>
      </header>

      {slides.length > 0 ? (
        <section aria-labelledby="preview-slides-heading" className="grid gap-4">
          <h3 id="preview-slides-heading" className="text-lg font-semibold">
            Slides
          </h3>
          <div className="grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
            <ol className="order-2 flex snap-x snap-mandatory overflow-x-auto rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] lg:order-1 lg:block lg:max-h-[28rem] lg:self-start lg:snap-none lg:overflow-y-auto">
              {slides.map((slide, idx) => {
                const active = idx === safeIndex;
                return (
                  <li
                    key={slide.id}
                    className={`w-[min(12.5rem,72%)] shrink-0 snap-start border-r border-[var(--border-hairline)] last:border-r-0 lg:w-auto lg:border-r-0 ${
                      idx > 0 ? "lg:border-t" : ""
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSlideIndex(idx)}
                      className={`flex min-h-11 w-full flex-col gap-2 px-3 py-3 text-left text-sm ${
                        active
                          ? "bg-[var(--bg-hover)] font-semibold"
                          : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                      }`}
                    >
                      <div className="pointer-events-none overflow-hidden rounded-[var(--rounded-xs)] border border-[var(--border-hairline)]">
                        <SlideStage slide={slide} materials={workspace.materials ?? []} />
                      </div>
                      <span className="flex items-start gap-2">
                        <span className="w-5 shrink-0 font-[family-name:var(--font-mono)] text-xs tabular-nums">
                          {idx + 1}
                        </span>
                        <span className="line-clamp-2 leading-snug">
                          {slideLabel(slide)}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>

            {activeSlide ? (
              <div className="order-1 overflow-hidden border border-[var(--border-hairline)] border-t-4 border-t-[var(--accent-primary)] bg-[var(--bg-surface)] lg:order-2">
                <p className="border-b border-[var(--border-hairline)] px-4 py-3 font-[family-name:var(--font-mono)] text-xs tabular-nums text-[var(--text-secondary)]">
                  Slide {safeIndex + 1} of {slides.length}
                </p>
                <SlideStage slide={activeSlide} live materials={workspace.materials ?? []} />
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {questions.length > 0 ? (
        <section aria-labelledby="preview-quiz-heading">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 id="preview-quiz-heading" className="text-lg font-semibold">
              Student quiz
            </h3>
            <Link
              href={sharePath}
              target="_blank"
              rel="noopener noreferrer"
              className="font-[family-name:var(--font-mono)] text-sm text-[var(--accent-ink)] underline"
            >
              {sharePath}
            </Link>
          </div>
          <ol className="mt-4 grid gap-3">
            {questions.slice(0, 4).map((question, index) => (
              <li
                key={question.id}
                className="rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3"
              >
                <p className="font-[family-name:var(--font-mono)] text-xs tabular-nums text-[var(--text-secondary)]">
                  Q{index + 1}
                </p>
                <p className="mt-1 text-sm font-medium leading-6">
                  {question.prompt}
                </p>
                {"choices" in question ? (
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {question.choices.slice(0, 4).map((choice) => (
                      <li
                        key={choice.id}
                        className="inline-flex items-center gap-1.5 rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] px-2 py-1 text-xs"
                      >
                        {choice.shape ? <ShapeMark shape={choice.shape} /> : null}
                        {choice.text}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {homework.length > 0 ? (
        <section aria-labelledby="preview-homework-heading">
          <h3 id="preview-homework-heading" className="text-lg font-semibold">
            Homework
          </h3>
          <ol className="mt-4 grid gap-2">
            {homework.slice(0, 4).map((item, index) => (
              <li
                key={item.id}
                className="rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 text-sm"
              >
                <span className="font-[family-name:var(--font-mono)] text-xs tabular-nums text-[var(--text-secondary)]">
                  {index + 1}.
                </span>{" "}
                {item.prompt}
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </div>
  );
};
