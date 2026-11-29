"use client";

import { Button, ThemeShell } from "@oku/ui";
import Link from "next/link";
import type { ReactElement, ReactNode } from "react";
import { useEffect, useState } from "react";
import {
  AccountAuthForm,
  type AuthUser,
} from "@/components/lessons/account-auth-form";
import { GradePill } from "@/components/lessons/grade-pill";
import { PlayIcon, TrophyIcon } from "@/components/lessons/lesson-icons";
import { QuizPlayer } from "@/components/quiz/quiz-player";
import type { LessonWorkspace, QuizLeaderboardEntry } from "@/lib/lesson-studio";
import type {
  QuizItem,
  QuizConfig,
  QuizResponse,
  QuizResult,
  QuizReveal,
} from "@/lib/quiz";

export type StudentQuizPlacement = "live" | "homework";

interface StudentQuizPageProps {
  placement: StudentQuizPlacement;
  shareCode: string;
}

interface PlacementCopy {
  shellTitle: (lesson: LessonWorkspace | null) => string;
  config: Partial<QuizConfig>;
  loading: string;
  emptyTitle: string;
  emptyBody: ReactNode;
  emptyAction: ReactNode;
  authSubtitle: string;
  submitFailed: string;
  completeTitle: string;
  startLabel: string;
  retryLabel: string;
  intro: (count: number) => string;
  introFooter: ReactNode;
  showLeaderboard: boolean;
}

const getPlacementCopy = (
  placement: StudentQuizPlacement,
  shareCode: string,
): PlacementCopy =>
  placement === "live"
    ? {
        shellTitle: (lesson) => (lesson ? lesson.title : "Class Quiz"),
        config: {
          timed: true,
          showResultLive: true,
          showExplanation: false,
          speedBonus: true,
          showSummary: true,
        },
        loading: "Loading quiz…",
        emptyTitle: "Quiz code not found",
        emptyBody: (
          <>
            No live quiz matched code{" "}
            <code className="font-[family-name:var(--font-mono)]">
              {shareCode}
            </code>
            .
          </>
        ),
        emptyAction: (
          <Link
            href="/play/ek-soccer-9a"
            className="mt-4 inline-flex text-sm font-medium text-[var(--accent-ink)] underline"
          >
            Try the sample quiz
          </Link>
        ),
        authSubtitle:
          "Create a light student account to play and appear on the class leaderboard.",
        submitFailed: "Could not submit quiz",
        completeTitle: "Quiz complete",
        startLabel: "Start quiz",
        retryLabel: "Play again",
        intro: (count) => `${count} questions · timed · speed bonus`,
        introFooter: (
          <p className="mt-4 text-xs text-[var(--text-secondary)]">
            Homework?{" "}
            <Link href={`/play/${shareCode}/homework`} className="underline">
              Open practice set
            </Link>
          </p>
        ),
        showLeaderboard: true,
      }
    : {
        shellTitle: () => "Homework",
        config: {
          timed: false,
          showResultLive: true,
          showExplanation: true,
          speedBonus: false,
          showSummary: true,
        },
        loading: "Loading…",
        emptyTitle: "No homework quiz",
        emptyBody: "This lesson has no homework questions yet.",
        emptyAction: (
          <Link
            href={`/play/${shareCode}`}
            className="mt-4 inline-block text-sm underline"
          >
            Back to live quiz
          </Link>
        ),
        authSubtitle: "Sign in to save your homework attempt.",
        submitFailed: "Could not submit homework",
        completeTitle: "Homework complete",
        startLabel: "Start homework",
        retryLabel: "Try again",
        intro: (count) =>
          `${count} practice questions · untimed · explain your work`,
        introFooter: null,
        showLeaderboard: false,
      };

const SURFACE_CLASS =
  "rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8";

export const StudentQuizPage = ({
  placement,
  shareCode,
}: StudentQuizPageProps): ReactElement => {
  const copy = getPlacementCopy(placement, shareCode);
  const isLive = placement === "live";

  const [lesson, setLesson] = useState<LessonWorkspace | null>(null);
  const [questions, setQuestions] = useState<QuizItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [student, setStudent] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [finalEntry, setFinalEntry] = useState<QuizLeaderboardEntry | null>(
    null,
  );
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const boot = async (): Promise<void> => {
      try {
        const res = await fetch("/api/auth/me");
        if (!active) return;
        if (res.ok) {
          const data = (await res.json()) as { user?: AuthUser };
          if (data.user?.role === "student") {
            setStudent(data.user);
          }
        }
      } catch {
        // Stay signed out.
      } finally {
        if (active) setAuthChecked(true);
      }
    };
    void boot();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const loadQuiz = async (): Promise<void> => {
      try {
        const res = await fetch(
          `/api/lessons/share/${encodeURIComponent(shareCode)}?placement=${placement}`,
        );
        if (res.ok && active) {
          const data = (await res.json()) as {
            lesson?: LessonWorkspace;
            questions?: QuizItem[];
          };
          if (data.lesson) setLesson(data.lesson);
          if (data.questions) setQuestions(data.questions);
          else if (data.lesson) {
            setQuestions(
              placement === "live" ? data.lesson.questions : data.lesson.homework,
            );
          }
        }
      } catch {
        // Offline.
      } finally {
        if (active) setLoaded(true);
      }
    };
    void loadQuiz();
    return () => {
      active = false;
    };
  }, [shareCode, placement]);

  const handleSignOut = async (): Promise<void> => {
    await fetch("/api/auth/logout", { method: "POST" });
    setStudent(null);
    setPlaying(false);
  };

  const onSubmitItem = async (
    response: QuizResponse,
  ): Promise<QuizReveal | null> => {
    const res = await fetch(
      `/api/lessons/share/${encodeURIComponent(shareCode)}/attempts`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ placement, reveal: response }),
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { reveal?: QuizReveal };
    return data.reveal ?? null;
  };

  const onComplete = async (result: QuizResult): Promise<void> => {
    setSubmitError(null);
    try {
      const res = await fetch(
        `/api/lessons/share/${encodeURIComponent(shareCode)}/attempts`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            placement,
            answers: result.items.map((item) => item.response),
          }),
        },
      );
      const data = (await res.json()) as {
        error?: string;
        entry?: QuizLeaderboardEntry;
        leaderboard?: QuizLeaderboardEntry[];
        lesson?: LessonWorkspace;
      };
      if (!res.ok || !data.entry) {
        setSubmitError(data.error ?? copy.submitFailed);
        return;
      }
      setFinalEntry(data.entry);
      if (copy.showLeaderboard && data.lesson) {
        setLesson({
          ...data.lesson,
          leaderboard: data.leaderboard ?? data.lesson.leaderboard,
        });
      }
      setPlaying(false);
    } catch {
      setSubmitError("Network error while submitting");
    }
  };

  const studentRail = student ? (
    <div className="grid gap-3 px-2">
      <p className="truncate font-[family-name:var(--font-mono)] text-xs">
        {student.displayName}
      </p>
      <Button variant="rail" size="sm" onClick={() => void handleSignOut()}>
        Sign out
      </Button>
    </div>
  ) : undefined;

  const renderBody = (): ReactNode => {
    if (!loaded) {
      return (
        <p className="text-sm text-[var(--text-secondary)]">{copy.loading}</p>
      );
    }
    if (!lesson || questions.length === 0) {
      return (
        <section className={SURFACE_CLASS} data-testid="quiz-missing">
          <h1 className="text-2xl font-bold tracking-[-0.02em]">
            {copy.emptyTitle}
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            {copy.emptyBody}
          </p>
          {copy.emptyAction}
        </section>
      );
    }
    if (!authChecked) {
      return (
        <p className="text-sm text-[var(--text-secondary)]">Checking account…</p>
      );
    }
    if (!student) {
      return (
        <AccountAuthForm
          role="student"
          title="Student sign-in"
          subtitle={copy.authSubtitle}
          onAuthenticated={setStudent}
        />
      );
    }
    if (finalEntry && !playing) {
      return (
        <section className="space-y-6" data-testid="quiz-complete">
          <div className={SURFACE_CLASS}>
            <div className="flex items-center gap-2">
              {isLive ? <TrophyIcon className="size-5" /> : null}
              <h1 className="text-2xl font-bold tracking-[-0.02em]">
                {copy.completeTitle}
              </h1>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <GradePill grade={finalEntry.gradeFiveScale} />
              <p className="font-[family-name:var(--font-mono)] text-sm tabular-nums">
                {isLive ? `${finalEntry.scorePoints} pts · ` : ""}
                {finalEntry.correctCount}/{finalEntry.totalQuestions} correct
              </p>
            </div>
            <Button
              className="mt-5"
              onClick={() => {
                setFinalEntry(null);
                setPlaying(true);
              }}
            >
              <PlayIcon /> {copy.retryLabel}
            </Button>
          </div>
          {copy.showLeaderboard && lesson.leaderboard.length > 0 ? (
            <div>
              <h2 className="text-lg font-semibold">Class leaderboard</h2>
              <ol className="mt-3 space-y-2">
                {lesson.leaderboard.slice(0, 10).map((row, idx) => (
                  <li
                    key={row.id}
                    className="flex items-center justify-between rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-sm"
                  >
                    <span>
                      <span className="font-[family-name:var(--font-mono)] text-xs tabular-nums text-[var(--text-secondary)]">
                        {idx + 1}.
                      </span>{" "}
                      {row.studentName}
                    </span>
                    <span className="font-[family-name:var(--font-mono)] tabular-nums">
                      {row.scorePoints}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
        </section>
      );
    }
    if (playing) {
      return (
        <div>
          {submitError ? (
            <p className="mb-3 text-sm text-[var(--grade-two)]">{submitError}</p>
          ) : null}
          <QuizPlayer
            questions={questions}
            config={copy.config}
            onSubmitItem={onSubmitItem}
            onComplete={(result) => {
              void onComplete(result);
            }}
          />
        </div>
      );
    }
    return (
      <section className={SURFACE_CLASS}>
        <h1 className="text-2xl font-bold tracking-[-0.02em]">{lesson.title}</h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          {copy.intro(questions.length)}
        </p>
        <Button
          className="mt-5"
          data-testid="quiz-start"
          onClick={() => setPlaying(true)}
        >
          <PlayIcon /> {copy.startLabel}
        </Button>
        {copy.introFooter}
      </section>
    );
  };

  return (
    <ThemeShell title={copy.shellTitle(lesson)} rail={studentRail}>
      <div className="mx-auto max-w-3xl">{renderBody()}</div>
    </ThemeShell>
  );
};
