"use client";

import { buttonClasses, ChevronDownIcon } from "@oku/ui";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@oku/ui/menu";
import { useState, type ReactElement } from "react";
import { PlusIcon } from "@/components/lessons/lesson-icons";
import type { QuizItemKind } from "@/lib/quiz";
import { QUIZ_KIND_OPTIONS } from "./quiz-kinds";

interface AddQuizQuestionButtonProps {
  disabled?: boolean;
  onAdd: (kind: QuizItemKind) => void;
}

export const AddQuizQuestionButton = ({
  disabled = false,
  onAdd,
}: AddQuizQuestionButtonProps): ReactElement => {
  const [open, setOpen] = useState(false);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        disabled={disabled}
        className={buttonClasses({ variant: "ghost", size: "sm" })}
      >
        <PlusIcon />
        Add question
        <ChevronDownIcon
          className={
            open ? "rotate-180 transition-transform" : "transition-transform"
          }
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" aria-label="Question type">
        {QUIZ_KIND_OPTIONS.map((option) => (
          <DropdownMenuItem
            key={option.kind}
            label={option.label}
            detail={option.detail}
            onSelect={() => onAdd(option.kind)}
          />
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
