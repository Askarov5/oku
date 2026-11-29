"use client";

import {
  Button,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
} from "@oku/ui";
import type { ReactElement } from "react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { ClockIcon } from "@/components/lessons/lesson-icons";
import { QuizLaunchSurface } from "@/components/lessons/quiz-launch-surface";
import { SlideStage } from "@/components/slides";
import { SlideMarkdown } from "@/components/slides/slide-markdown";
import type { MaterialPlayback } from "@/lib/materials";
import type {
  LessonAccess,
  LessonSlide,
  QuizLeaderboardEntry,
} from "@/lib/lesson-studio";

type PresenterMode = "slides" | "quiz";

interface TeachPresenterModalProps {
  open: boolean;
  lessonId: string;
  lessonTitle: string;
  minutesPerLesson: number;
  slides: LessonSlide[];
  materials?: MaterialPlayback[];
  initialIndex: number;
  shareCode: string;
  access: LessonAccess;
  hasQuiz: boolean;
  leaderboard?: QuizLeaderboardEntry[];
  onAccessChange?: (access: LessonAccess) => void;
  onClose: () => void;
}

const formatClock = (secondsLeft: number): string => {
  const safe = Math.max(0, secondsLeft);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
};

export const TeachPresenterModal = ({
  open,
  lessonId,
  lessonTitle,
  minutesPerLesson,
  slides,
  materials = [],
  initialIndex,
  shareCode,
  access,
  hasQuiz,
  leaderboard = [],
  onAccessChange,
  onClose,
}: TeachPresenterModalProps): ReactElement | null => {
  const [index, setIndex] = useState(initialIndex);
  const [mode, setMode] = useState<PresenterMode>("slides");
  const [showNotes, setShowNotes] = useState(true);
  const [running, setRunning] = useState(true);
  const [secondsLeft, setSecondsLeft] = useState(minutesPerLesson * 60);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setIndex(initialIndex);
    setMode("slides");
  }, [initialIndex, open]);

  useEffect(() => {
    setSecondsLeft(minutesPerLesson * 60);
  }, [minutesPerLesson, open]);

  useEffect(() => {
    if (!open || !running) return undefined;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open, running]);

  useEffect(() => {
    if (!open) return undefined;
    restoreFocusRef.current = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const root = dialogRef.current;
    const focusable = (): HTMLElement[] =>
      root
        ? [
            ...root.querySelectorAll<HTMLElement>(
              'button:not([disabled]), a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
            ),
          ]
        : [];
    focusable()[0]?.focus();

    const trapTab = (event: KeyboardEvent): void => {
      if (event.key !== "Tab") return;
      const items = focusable();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", trapTab);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", trapTab);
      restoreFocusRef.current?.focus();
    };
  }, [open]);

  const onPresenterKey = useEffectEvent((event: KeyboardEvent): void => {
    if (event.key === "Escape") {
      if (mode === "quiz") {
        setMode("slides");
        return;
      }
      onClose();
      return;
    }
    if (mode === "quiz") return;
    if (event.key === "ArrowRight") {
      setIndex((prev) => Math.min(slides.length - 1, prev + 1));
    } else if (event.key === "ArrowLeft") {
      setIndex((prev) => Math.max(0, prev - 1));
    }
  });

  useEffect(() => {
    if (!open) return undefined;
    window.addEventListener("keydown", onPresenterKey);
    return () => window.removeEventListener("keydown", onPresenterKey);
  }, [open]);

  if (!open || slides.length === 0) {
    return null;
  }

  const slide = slides[Math.min(index, slides.length - 1)]!;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Teaching presenter — ${lessonTitle}`}
      className="fixed inset-0 z-50 flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]"
    >
      <header
        data-surface="rail"
        className="flex flex-wrap items-center justify-between gap-3 border-b-4 border-[var(--accent-primary)] bg-[var(--bg-rail)] px-4 py-3 text-[var(--text-on-rail)] sm:px-8"
      >
        <div className="flex min-w-0 items-center gap-3">
          <span className="text-lg font-bold tracking-[-0.02em]">oku</span>
          <span aria-hidden className="h-4 w-px bg-[var(--rail-line)]" />
          <p className="truncate text-sm font-medium">{lessonTitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setRunning((prev) => !prev)}
            title={running ? "Pause class timer" : "Resume class timer"}
            className="inline-flex min-h-11 items-center gap-2 rounded-[var(--rounded-xs)] border border-[var(--rail-line)] px-3 py-1.5 font-[family-name:var(--font-mono)] text-xs font-semibold tabular-nums text-[var(--text-on-rail)] hover:bg-[var(--rail-hover)]"
          >
            <ClockIcon className="size-4" />
            {formatClock(secondsLeft)} {running ? "" : "· paused"}
          </button>

          {mode === "slides" ? (
            <Button
              variant="rail"
              size="sm"
              onClick={() => setShowNotes((prev) => !prev)}
            >
              {showNotes ? "Hide notes" : "Speaker notes"}
            </Button>
          ) : null}

          {hasQuiz ? (
            <Button
              variant="rail"
              size="sm"
              onClick={() =>
                setMode((prev) => (prev === "quiz" ? "slides" : "quiz"))
              }
            >
              {mode === "quiz" ? "Back to slides" : "Start quiz"}
            </Button>
          ) : null}

          <Button
            variant="rail"
            size="icon"
            aria-label="Exit classroom presenter"
            onClick={onClose}
          >
            <CloseIcon />
          </Button>
        </div>
      </header>

      {mode === "quiz" ? (
        <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col overflow-y-auto px-4 py-5 sm:px-10">
          <div className="min-h-0 flex-1 rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] border-t-4 border-t-[var(--accent-primary)] bg-[var(--bg-surface)] p-4 sm:p-8">
            <QuizLaunchSurface
              lessonId={lessonId}
              shareCode={shareCode}
              access={access}
              initialLeaderboard={leaderboard}
              onAccessChange={onAccessChange}
              onClose={() => setMode("slides")}
              embedded
            />
          </div>
        </div>
      ) : (
        <>
          <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col justify-center overflow-y-auto px-4 py-5 sm:px-10">
            <div className="oku-stage-enter overflow-hidden border border-[var(--border-hairline)] border-t-4 border-t-[var(--accent-primary)] bg-[var(--bg-surface)]">
              <div className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-4 py-3 font-[family-name:var(--font-mono)] text-xs tabular-nums text-[var(--text-secondary)] sm:px-6">
                <span>
                  Slide {index + 1} / {slides.length}
                </span>
              </div>
              <SlideStage slide={slide} live materials={materials} />
            </div>

            {showNotes && slide.speakerNotes ? (
              <div className="mt-4 rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-3.5 text-sm leading-6 text-[var(--text-secondary)] [&_p]:my-1">
                <span className="font-semibold text-[var(--text-primary)]">
                  Speaker cue:{" "}
                </span>
                <SlideMarkdown text={slide.speakerNotes} />
              </div>
            ) : null}
          </div>

          <footer className="flex items-center justify-between gap-4 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 sm:px-8">
            <Button
              variant="ghost"
              disabled={index === 0}
              onClick={() => setIndex((prev) => Math.max(0, prev - 1))}
            >
              <ChevronLeftIcon />
              Previous slide
            </Button>

            <span className="font-[family-name:var(--font-mono)] text-xs tabular-nums text-[var(--text-secondary)]">
              Use Left / Right arrow keys
            </span>

            <Button
              variant={index === slides.length - 1 ? "ghost" : "primary"}
              disabled={index === slides.length - 1}
              onClick={() =>
                setIndex((prev) => Math.min(slides.length - 1, prev + 1))
              }
            >
              Next slide
              <ChevronRightIcon />
            </Button>
          </footer>
        </>
      )}
    </div>
  );
};
