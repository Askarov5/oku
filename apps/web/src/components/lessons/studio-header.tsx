import { Button, buttonClasses } from "@oku/ui";
import Link from "next/link";
import type { ReactElement } from "react";
import {
  HoverLabel,
  LessonAccessControls,
} from "@/components/lessons/lesson-access-controls";
import {
  ExternalLinkIcon,
  PlayIcon,
} from "@/components/lessons/lesson-icons";
import type { LessonAccess, LessonWorkspace } from "@/lib/lesson-studio";

export interface StudioHeaderProps {
  workspace: LessonWorkspace;
  generatingPlan: boolean;
  generatingMaterials: boolean;
  onUpdateTitle: (title: string) => void;
  onAccessChange: (access: LessonAccess) => Promise<void>;
  onRegenerateMaterials: () => void;
  onStartTeaching: (startAt: number) => void;
}

export const StudioHeader = ({
  workspace,
  generatingPlan,
  generatingMaterials,
  onUpdateTitle,
  onAccessChange,
  onRegenerateMaterials,
  onStartTeaching,
}: StudioHeaderProps): ReactElement => {
  return (
    <header className="flex flex-col gap-4 border-b border-[var(--border-hairline)] pb-4 lg:flex-row lg:items-start lg:justify-between">
      <div className="min-w-0 lg:flex-1">
        <div className="flex flex-wrap items-center gap-2">
          {workspace.isSample ? (
            <h2 className="text-balance break-words text-2xl font-bold tracking-[-0.02em] sm:text-3xl">
              {workspace.title}
            </h2>
          ) : (
            <input
              type="text"
              aria-label="Lesson title"
              value={workspace.title}
              onChange={(event) => onUpdateTitle(event.target.value)}
              className="min-w-0 flex-1 border-0 bg-transparent text-balance text-2xl font-bold tracking-[-0.02em] text-[var(--text-primary)] outline-none ring-0 focus:ring-0 sm:text-3xl"
            />
          )}
          {workspace.isSample ? (
            <span className="rounded-[var(--rounded-xs)] border border-[var(--border-control)] bg-[var(--bg-surface)] px-2 py-0.5 font-[family-name:var(--font-mono)] text-xs text-[var(--text-secondary)]">
              Sample lesson
            </span>
          ) : null}
        </div>
        <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-[family-name:var(--font-mono)] text-xs tabular-nums text-[var(--text-secondary)]">
          <span>{workspace.bookTitle}</span>
          <span aria-hidden>·</span>
          <span>{workspace.audience}</span>
          <span aria-hidden>·</span>
          <span>
            {workspace.amountOfLessons === 1
              ? `${workspace.minutesPerLesson} min`
              : `${workspace.amountOfLessons} lessons × ${workspace.minutesPerLesson} min`}
          </span>
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <LessonAccessControls
          workspace={workspace}
          onAccessChange={onAccessChange}
        />
        {!workspace.isSample ? (
          <Button
            size="sm"
            variant="secondary"
            disabled={
              generatingMaterials ||
              generatingPlan ||
              workspace.stage === "generating_materials" ||
              workspace.stage === "generating_plan"
            }
            aria-busy={generatingMaterials}
            onClick={onRegenerateMaterials}
          >
            {generatingMaterials ||
            workspace.stage === "generating_materials"
              ? "Regenerating…"
              : "Regenerate materials"}
          </Button>
        ) : null}
        {workspace.questions.length > 0 &&
        (workspace.access === "private" ||
          workspace.access === "public" ||
          workspace.isSample) ? (
          <HoverLabel panel="Student quiz, opens in a new tab" align="end">
            <Link
              href={`/play/${workspace.shareCode}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Student quiz, opens in a new tab"
              className={buttonClasses({
                variant: "ghost",
                size: "sm",
                className: "px-2 coarse:min-h-11 coarse:min-w-11",
              })}
            >
              <ExternalLinkIcon />
            </Link>
          </HoverLabel>
        ) : null}
        {workspace.slides.length > 0 ? (
          <HoverLabel panel="Start teaching" align="end">
            <Button
              size="sm"
              aria-label="Start teaching"
              onClick={() => onStartTeaching(0)}
            >
              <PlayIcon />
              <span className="hidden sm:inline">Teach</span>
            </Button>
          </HoverLabel>
        ) : null}
      </div>
    </header>
  );
};
