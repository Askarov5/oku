"use client";

import type { ReactElement } from "react";
import { HelpMark } from "@/components/help-mark";
import { QuizItemEditor } from "@/components/quiz/quiz-item-editor";
import type { QuizItem } from "@/lib/quiz";

interface QuizItemListProps {
  items: QuizItem[];
  readOnly?: boolean;
  onChangeItems: (items: QuizItem[]) => void;
  /** Controls the closing sentence of the guidance note. */
  noteTarget: "quiz" | "homework";
}

export const QuizItemList = ({
  items,
  readOnly = false,
  onChangeItems,
  noteTarget,
}: QuizItemListProps): ReactElement => (
  <fieldset disabled={readOnly} className="m-0 min-w-0 space-y-4 border-0 p-0">
    <p className="flex items-center gap-2 text-sm">
      <span className="font-medium">Mark the correct answer, then save.</span>
      <HelpMark label="How to mark an answer" align="start">
        {`Use the radio button or checkboxes beside the right options, choose True or False, enter the accepted number range, pick each match from its dropdown, or write ordering steps in sequence. Save the ${noteTarget} when you are done.`}
      </HelpMark>
    </p>
    {items.map((item) => (
      <QuizItemEditor
        key={item.id}
        item={item}
        canRemove={items.length > 1}
        onChange={(next) =>
          onChangeItems(items.map((row) => (row.id === next.id ? next : row)))
        }
        onRemove={() => onChangeItems(items.filter((row) => row.id !== item.id))}
      />
    ))}
  </fieldset>
);
