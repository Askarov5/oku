"use client";

import { Button } from "@oku/ui";
import type { ReactElement } from "react";
import { useState } from "react";
import { GradePill } from "@/components/lessons/grade-pill";
import { TrophyIcon } from "@/components/lessons/lesson-icons";
import { QuizItemList } from "@/components/lessons/quiz-item-list";
import { QuizShareCard } from "@/components/lessons/quiz-share-card";
import { SegmentedTabs } from "@/components/segmented-tabs";
import { AddQuizQuestionButton } from "@/components/quiz/add-quiz-question-button";
import { createBlankQuizItem } from "@/components/quiz/quiz-item-editor";
import type { QuizLeaderboardEntry } from "@/lib/lesson-studio";
import type { QuizItem, QuizItemKind } from "@/lib/quiz";

type KahootView = "questions" | "leaderboard";

interface LessonKahootPanelProps {
  shareCode: string;
  questions: QuizItem[];
  leaderboard: QuizLeaderboardEntry[];
  readOnly?: boolean;
  dirty?: boolean;
  saving?: boolean;
  justSaved?: boolean;
  onChangeQuestions: (questions: QuizItem[]) => void;
  onSave?: () => void;
}

export const LessonKahootPanel = ({
  shareCode,
  questions,
  leaderboard,
  readOnly = false,
  dirty = false,
  saving = false,
  justSaved = false,
  onChangeQuestions,
  onSave,
}: LessonKahootPanelProps): ReactElement => {
  const [view, setView] = useState<KahootView>("questions");
  const addQuestion = (kind: QuizItemKind): void => {
    const item = createBlankQuizItem(kind);
    onChangeQuestions([...questions, item]);
    window.requestAnimationFrame(() => {
      document.getElementById(`quiz-item-${item.id}`)?.scrollIntoView({
        block: "nearest",
      });
    });
  };
  const canSave = Boolean(onSave) && !readOnly && dirty && !saving;
  const saveLabel = saving
    ? "Saving…"
    : justSaved && !dirty
      ? "Saved"
      : "Save quiz";

  const sharePath = `/play/${shareCode}`;

  return (
    <div className="grid gap-6">
      <QuizShareCard
        title="Shareable student quiz"
        description="Students open the link or scan the QR, sign in as a student, and get auto-graded on the 2–5 scale."
        path={sharePath}
        copyLabel="Copy student link"
        openLabel="Play as student"
      />

      <div className="flex flex-col gap-3 border-b border-[var(--border-hairline)] pb-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <SegmentedTabs
          semantics="pressed"
          ariaLabel="Quiz studio view"
          itemClassName="flex-1 justify-center sm:flex-none"
          items={[
            { id: "questions", label: `Questions (${questions.length})` },
            {
              id: "leaderboard",
              icon: <TrophyIcon />,
              label: `Leaderboard (${leaderboard.length})`,
            },
          ]}
          value={view}
          onChange={(id) => setView(id as KahootView)}
        />
        {view === "questions" ? (
          <div className="flex flex-wrap items-center gap-2">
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
            <AddQuizQuestionButton disabled={readOnly} onAdd={addQuestion} />
          </div>
        ) : null}
      </div>

      {view === "questions" ? (
        <QuizItemList
          items={questions}
          onChangeItems={onChangeQuestions}
          noteTarget="quiz"
        />
      ) : (
        <div className="overflow-hidden rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
          {leaderboard.length === 0 ? (
            <p className="p-5 text-sm text-[var(--text-secondary)]">
              No student attempts yet. Share the quiz link to start collecting
              results.
            </p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-[family-name:var(--font-mono)] text-xs uppercase tracking-wide text-[var(--text-secondary)]">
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
          )}
        </div>
      )}
    </div>
  );
};
