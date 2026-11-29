"use client";

import { Button } from "@oku/ui";
import type { ReactElement } from "react";
import { GradePill } from "@/components/lessons/grade-pill";
import { PlusIcon } from "@/components/lessons/lesson-icons";
import { QuizItemList } from "@/components/lessons/quiz-item-list";
import { QuizShareCard } from "@/components/lessons/quiz-share-card";
import { createBlankQuizItem } from "@/components/quiz/quiz-item-editor";
import type { QuizLeaderboardEntry } from "@/lib/lesson-studio";
import type { QuizItem } from "@/lib/quiz";

interface LessonHomeworkPanelProps {
  shareCode: string;
  lessonTitle: string;
  homework: QuizItem[];
  attempts?: QuizLeaderboardEntry[];
  readOnly?: boolean;
  dirty?: boolean;
  saving?: boolean;
  justSaved?: boolean;
  onChangeHomework: (items: QuizItem[]) => void;
  onSave?: () => void;
}

export const LessonHomeworkPanel = ({
  shareCode,
  lessonTitle,
  homework,
  attempts = [],
  readOnly = false,
  dirty = false,
  saving = false,
  justSaved = false,
  onChangeHomework,
  onSave,
}: LessonHomeworkPanelProps): ReactElement => {
  const sharePath = `/play/${shareCode}/homework`;
  const canSave = Boolean(onSave) && !readOnly && dirty && !saving;
  const saveLabel = saving
    ? "Saving…"
    : justSaved && !dirty
      ? "Saved"
      : "Save homework";

  return (
    <div className="grid gap-5">
      <QuizShareCard
        title="Auto-graded homework"
        description="Untimed practice with explanations required. Students open the link and submit work notes with each answer."
        meta={`${lessonTitle} · ${homework.length} ${homework.length === 1 ? "question" : "questions"}`}
        path={sharePath}
        copyLabel="Copy homework link"
        openLabel="Open as student"
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h4 className="text-base font-semibold">Questions</h4>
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
          <Button
            variant="ghost"
            size="sm"
            disabled={readOnly}
            onClick={() =>
              onChangeHomework([
                ...homework,
                {
                  ...createBlankQuizItem("multiple_choice"),
                  requireExplanation: true,
                },
              ])
            }
          >
            <PlusIcon />
            Add question
          </Button>
        </div>
      </div>

      <QuizItemList
        items={homework}
        onChangeItems={onChangeHomework}
        noteTarget="homework"
      />
      {attempts.length > 0 ? (
        <div>
          <h4 className="mb-3 text-base font-semibold">Homework attempts</h4>
          <ul className="divide-y divide-[var(--border-hairline)] rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            {attempts.map((row) => (
              <li
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
              >
                <span className="font-medium">{row.studentName}</span>
                <div className="flex items-center gap-3">
                  <span className="font-[family-name:var(--font-mono)] tabular-nums text-[var(--text-secondary)]">
                    {row.correctCount}/{row.totalQuestions}
                  </span>
                  <GradePill grade={row.gradeFiveScale} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
};
