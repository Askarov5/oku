"use client";

import { Button, buttonClasses } from "@oku/ui";
import Link from "next/link";
import type { ReactElement } from "react";
import { useCallback, useEffect, useState } from "react";
import { GradePill } from "@/components/lessons/grade-pill";
import {
  CheckIcon,
  CopyIcon,
  ExternalLinkIcon,
} from "@/components/lessons/lesson-icons";
import { QrMatrix } from "@/components/lessons/qr-matrix";
import type {
  LessonAccess,
  QuizLeaderboardEntry,
} from "@/lib/lesson-studio";

interface QuizLaunchSurfaceProps {
  lessonId: string;
  shareCode: string;
  access: LessonAccess;
  initialLeaderboard?: QuizLeaderboardEntry[];
  onAccessChange?: (access: LessonAccess) => void;
  onClose?: () => void;
  /** Compact chrome for embedding inside the presenter. */
  embedded?: boolean;
}

export const QuizLaunchSurface = ({
  lessonId,
  shareCode,
  access,
  initialLeaderboard = [],
  onAccessChange,
  onClose,
  embedded = false,
}: QuizLaunchSurfaceProps): ReactElement => {
  const sharePath = `/play/${shareCode}`;
  const shareable = access === "private" || access === "public";
  const [leaderboard, setLeaderboard] =
    useState<QuizLeaderboardEntry[]>(initialLeaderboard);
  const [copied, setCopied] = useState(false);
  const [openingAccess, setOpeningAccess] = useState(false);
  const [accessError, setAccessError] = useState<string | null>(null);

  const refreshLeaderboard = useCallback(async (): Promise<void> => {
    if (!shareable) return;
    try {
      const res = await fetch(
        `/api/lessons/share/${encodeURIComponent(shareCode)}`,
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        lesson?: { leaderboard?: QuizLeaderboardEntry[] };
      };
      if (data.lesson?.leaderboard) {
        setLeaderboard(data.lesson.leaderboard);
      }
    } catch {
      // Keep last known board.
    }
  }, [shareCode, shareable]);

  useEffect(() => {
    if (!shareable) return undefined;
    void refreshLeaderboard();
    const timer = window.setInterval(() => {
      void refreshLeaderboard();
    }, 4000);
    return () => window.clearInterval(timer);
  }, [refreshLeaderboard, shareable]);

  const copyLink = async (): Promise<void> => {
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}${sharePath}`
        : sharePath;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const openClassAccess = async (): Promise<void> => {
    setOpeningAccess(true);
    setAccessError(null);
    try {
      const res = await fetch(`/api/lessons/${encodeURIComponent(lessonId)}/access`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ access: "private" }),
      });
      const data = (await res.json()) as {
        lesson?: { access?: LessonAccess };
        error?: string;
      };
      if (!res.ok || !data.lesson?.access) {
        setAccessError(data.error ?? "Could not open class access");
        return;
      }
      onAccessChange?.(data.lesson.access);
    } catch {
      setAccessError("Could not open class access");
    } finally {
      setOpeningAccess(false);
    }
  };

  return (
    <div
      className={`grid h-full min-h-0 gap-8 ${
        embedded ? "" : "p-6 sm:p-10"
      } lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]`}
    >
      <div className="flex flex-col justify-center">
        <p className="font-[family-name:var(--font-mono)] text-xs uppercase tracking-wide text-[var(--accent-ink)]">
          Student quiz
        </p>
        <h2 className="mt-2 text-3xl font-bold tracking-[-0.02em] sm:text-4xl">
          Scan or open the link
        </h2>
        <p className="mt-3 max-w-[40ch] text-sm leading-6 text-[var(--text-secondary)]">
          Students join on their own devices. Scores appear on the board as they
          submit.
        </p>

        {!shareable ? (
          <div className="mt-6 rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
            <p className="text-sm leading-6 text-[var(--text-secondary)]">
              This lesson is still a draft. Open class access so students can
              reach the quiz link.
            </p>
            <Button
              className="mt-3"
              size="sm"
              disabled={openingAccess}
              onClick={() => void openClassAccess()}
            >
              {openingAccess ? "Opening…" : "Open class access"}
            </Button>
            {accessError ? (
              <p className="mt-2 text-sm text-[var(--text-secondary)]">
                {accessError}
              </p>
            ) : null}
          </div>
        ) : (
          <>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <code className="rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2.5 font-[family-name:var(--font-mono)] text-base font-semibold">
                {sharePath}
              </code>
              <Button variant="secondary" size="sm" onClick={() => void copyLink()}>
                {copied ? <CheckIcon /> : <CopyIcon />}
                {copied ? "Copied" : "Copy link"}
              </Button>
              <Link
                href={sharePath}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClasses({ variant: "primary", size: "sm" })}
              >
                <ExternalLinkIcon />
                Open quiz
              </Link>
            </div>
            <div className="mt-8">
              <QrMatrix value={sharePath} sizeClass="size-56 sm:size-64" />
            </div>
          </>
        )}

        {onClose ? (
          <Button variant="ghost" className="mt-8 w-fit" onClick={onClose}>
            Back to slides
          </Button>
        ) : null}
      </div>

      <div className="flex min-h-0 flex-col overflow-hidden rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="border-b border-[var(--border-hairline)] px-4 py-3 font-[family-name:var(--font-mono)] text-xs uppercase tracking-wide text-[var(--text-secondary)]">
          Leaderboard · {leaderboard.length}
        </div>
        {leaderboard.length === 0 ? (
          <p className="p-5 text-sm text-[var(--text-secondary)]">
            Waiting for students.
          </p>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-[family-name:var(--font-mono)] text-xs uppercase tracking-wide text-[var(--text-secondary)]">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Score</th>
                  <th className="px-4 py-3">Grade</th>
                </tr>
              </thead>
              <tbody>
                {leaderboard.map((row, index) => (
                  <tr
                    key={row.id}
                    className="border-b border-[var(--border-hairline)] last:border-0"
                  >
                    <td className="px-4 py-3 font-[family-name:var(--font-mono)] tabular-nums text-[var(--text-secondary)]">
                      {index + 1}
                    </td>
                    <td className="px-4 py-3 font-medium">{row.studentName}</td>
                    <td className="px-4 py-3 font-[family-name:var(--font-mono)] tabular-nums">
                      {row.scorePoints} · {row.correctCount}/{row.totalQuestions}
                    </td>
                    <td className="px-4 py-3">
                      <GradePill grade={row.gradeFiveScale} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
