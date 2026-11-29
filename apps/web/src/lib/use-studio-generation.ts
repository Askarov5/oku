import { useEffect, useState } from "react";
import type {
  LessonGenerateChoice,
  LessonGenerateMode,
} from "@/components/lessons/lesson-generate-dialog";
import type {
  LessonSetupDraft,
  LessonWorkspace,
  StudioBookOption,
} from "@/lib/lesson-studio";
import { defaultAudienceForBook } from "@/lib/lesson-studio";

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });

export interface UseStudioGenerationOptions {
  books: StudioBookOption[];
  setupDraft: LessonSetupDraft;
  activeWorkspace: LessonWorkspace | null;
  flushPendingSectionSaves: (lessonId: string) => Promise<void>;
  onSetStudioNotice: (notice: string | null) => void;
  onSetActiveLessonId: (id: string) => void;
  onSetWorkflowOverride: (stage: "studio" | "review_plan" | null) => void;
  onUpsertLesson: (lesson: LessonWorkspace) => void;
  onOpenPreviewFromLesson: (lesson: LessonWorkspace) => void;
}

export interface UseStudioGenerationReturn {
  generatingPlan: boolean;
  setGeneratingPlan: (generating: boolean) => void;
  generatingMaterials: boolean;
  setGeneratingMaterials: (generating: boolean) => void;
  generateDialog: LessonGenerateMode | null;
  setGenerateDialog: (mode: LessonGenerateMode | null) => void;
  handleGeneratePlan: (choice: LessonGenerateChoice) => void;
  handleRegeneratePlan: (choice: LessonGenerateChoice) => void;
  handleGenerateMaterials: (
    choice: LessonGenerateChoice,
    options: { openPreview: boolean },
  ) => void;
  confirmGenerate: (choice: LessonGenerateChoice) => void;
}

export const useStudioGeneration = ({
  books,
  setupDraft,
  activeWorkspace,
  flushPendingSectionSaves,
  onSetStudioNotice,
  onSetActiveLessonId,
  onSetWorkflowOverride,
  onUpsertLesson,
  onOpenPreviewFromLesson,
}: UseStudioGenerationOptions): UseStudioGenerationReturn => {
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [generatingMaterials, setGeneratingMaterials] = useState(false);
  const [generateDialog, setGenerateDialog] =
    useState<LessonGenerateMode | null>(null);

  const pollLessonUntil = async (
    lessonId: string,
    done: (lesson: LessonWorkspace) => boolean,
    /** Materials fan out many LLM calls; allow ~10 minutes before soft-timeout. */
    maxAttempts = 90,
  ): Promise<LessonWorkspace | null> => {
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      await sleep(attempt === 0 ? 600 : 1500);
      const res = await fetch(`/api/lessons/${lessonId}`);
      if (!res.ok) continue;
      const data = (await res.json()) as { lesson?: LessonWorkspace };
      if (!data.lesson) continue;
      onUpsertLesson(data.lesson);
      if (done(data.lesson)) return data.lesson;
      if (data.lesson.dbStage === "failed" || data.lesson.stage === "failed") {
        onSetStudioNotice(data.lesson.jobError ?? "Generation failed");
        return data.lesson;
      }
    }
    onSetStudioNotice(
      "Still generating in the background. Preview will unlock when materials are ready — you can stay on this page.",
    );
    return null;
  };

  const handleGeneratePlan = (choice: LessonGenerateChoice): void => {
    const book = books.find((item) => item.id === setupDraft.bookId) ?? books[0];
    const unit = book?.units[setupDraft.unitIndex] ?? book?.units[0];
    if (!book || !unit) {
      onSetStudioNotice("Choose a book and a unit before generating a lesson plan.");
      setGenerateDialog(null);
      return;
    }

    onSetStudioNotice(null);
    setGeneratingPlan(true);
    void (async () => {
      try {
        const res = await fetch("/api/lessons", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            bookId: book.id,
            unitId: unit.id,
            unitIndex: setupDraft.unitIndex,
            audience: setupDraft.audience.trim() || defaultAudienceForBook(book),
            amountOfLessons: setupDraft.amountOfLessons,
            minutesPerLesson: setupDraft.minutesPerLesson,
            creativeAngle: setupDraft.creativeAngle,
            deliverables: setupDraft.deliverables,
            attachments: setupDraft.attachments,
            model: choice.model,
            ...(choice.instruction ? { instruction: choice.instruction } : {}),
          }),
        });
        const data = (await res.json()) as {
          lesson?: LessonWorkspace;
          error?: string;
        };
        if (!res.ok || !data.lesson) {
          onSetStudioNotice(data.error ?? "Could not start plan generation");
          return;
        }
        setGenerateDialog(null);
        onUpsertLesson(data.lesson);
        onSetActiveLessonId(data.lesson.id);
        const finished = await pollLessonUntil(
          data.lesson.id,
          (lesson) =>
            lesson.stage === "review_plan" || lesson.dbStage === "review_plan",
        );
        if (finished?.jobError) {
          onSetStudioNotice(finished.jobError);
        }
      } catch {
        onSetStudioNotice("Network error while generating the plan");
      } finally {
        setGeneratingPlan(false);
      }
    })();
  };

  const handleRegeneratePlan = (choice: LessonGenerateChoice): void => {
    if (!activeWorkspace || activeWorkspace.isSample) return;
    setGeneratingPlan(true);
    onSetStudioNotice(null);
    void (async () => {
      try {
        const res = await fetch(`/api/lessons/${activeWorkspace.id}/plan`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: choice.model,
            ...(choice.instruction ? { instruction: choice.instruction } : {}),
          }),
        });
        const data = (await res.json()) as {
          lesson?: LessonWorkspace;
          error?: string;
        };
        if (!res.ok || !data.lesson) {
          onSetStudioNotice(data.error ?? "Could not regenerate the plan");
          return;
        }
        setGenerateDialog(null);
        onUpsertLesson(data.lesson);
        const finished = await pollLessonUntil(
          activeWorkspace.id,
          (lesson) =>
            lesson.stage === "review_plan" || lesson.dbStage === "review_plan",
        );
        if (finished?.jobError) {
          onSetStudioNotice(finished.jobError);
        }
      } catch {
        onSetStudioNotice("Network error while regenerating the plan");
      } finally {
        setGeneratingPlan(false);
      }
    })();
  };

  const handleGenerateMaterials = (
    choice: LessonGenerateChoice,
    options: { openPreview: boolean },
  ): void => {
    if (!activeWorkspace || activeWorkspace.isSample) return;
    setGeneratingMaterials(true);
    onSetStudioNotice(null);
    void (async () => {
      try {
        await flushPendingSectionSaves(activeWorkspace.id);
        const deliverables = choice.materialsOptions
          ? {
              ...activeWorkspace.deliverables,
              slideCount: choice.materialsOptions.slideCount,
              quizCount: choice.materialsOptions.quizCount,
              homeworkCount: choice.materialsOptions.homeworkCount,
            }
          : activeWorkspace.deliverables;
        // Persist plan edits before enqueueing materials.
        await fetch(`/api/lessons/${activeWorkspace.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            planBlocks: activeWorkspace.planBlocks,
            deliverables,
          }),
        });
        const res = await fetch(`/api/lessons/${activeWorkspace.id}/materials`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: choice.model,
            ...(choice.instruction ? { instruction: choice.instruction } : {}),
            ...(choice.materialsOptions
              ? { materialsOptions: choice.materialsOptions }
              : {}),
          }),
        });
        const data = (await res.json()) as {
          lesson?: LessonWorkspace;
          error?: string;
        };
        if (!res.ok || !data.lesson) {
          onSetStudioNotice(data.error ?? "Could not start materials generation");
          return;
        }
        setGenerateDialog(null);
        onUpsertLesson(data.lesson);
        const finished = await pollLessonUntil(
          activeWorkspace.id,
          (lesson) => lesson.stage === "studio" || lesson.dbStage === "studio",
          400,
        );
        if (finished) {
          if (options.openPreview) {
            onOpenPreviewFromLesson(finished);
          } else {
            onSetWorkflowOverride("studio");
          }
          if (finished.jobError) onSetStudioNotice(finished.jobError);
        }
      } catch {
        onSetStudioNotice("Network error while building materials");
      } finally {
        setGeneratingMaterials(false);
      }
    })();
  };

  const confirmGenerate = (choice: LessonGenerateChoice): void => {
    if (!generateDialog) return;
    if (generateDialog === "plan") {
      handleGeneratePlan(choice);
      return;
    }
    if (generateDialog === "regenerate-plan") {
      handleRegeneratePlan(choice);
      return;
    }
    handleGenerateMaterials(choice, {
      openPreview: generateDialog === "materials",
    });
  };

  /** If the active poll gave up early, keep soft-polling until materials land. */
  useEffect(() => {
    if (!activeWorkspace) return;
    const waiting =
      activeWorkspace.stage === "generating_materials" ||
      activeWorkspace.stage === "generating_plan";
    if (!waiting || generatingMaterials || generatingPlan) return;

    let alive = true;
    const sync = async (): Promise<void> => {
      try {
        const res = await fetch(`/api/lessons/${activeWorkspace.id}`);
        if (!res.ok || !alive) return;
        const data = (await res.json()) as { lesson?: LessonWorkspace };
        if (!alive || !data.lesson) return;
        onUpsertLesson(data.lesson);
        if (
          data.lesson.stage === "studio" ||
          data.lesson.dbStage === "studio"
        ) {
          onOpenPreviewFromLesson(data.lesson);
          return;
        }
        if (
          data.lesson.stage === "review_plan" ||
          data.lesson.dbStage === "review_plan"
        ) {
          onSetStudioNotice(null);
          onSetWorkflowOverride("review_plan");
        }
        if (data.lesson.stage === "failed" || data.lesson.dbStage === "failed") {
          onSetStudioNotice(data.lesson.jobError ?? "Generation failed");
        }
      } catch {
        // Ignore offline blips; interval retries.
      }
    };

    void sync();
    const timer = window.setInterval(() => {
      void sync();
    }, 3000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [
    activeWorkspace?.id,
    activeWorkspace?.stage,
    generatingMaterials,
    generatingPlan,
    onOpenPreviewFromLesson,
  ]);

  return {
    generatingPlan,
    setGeneratingPlan,
    generatingMaterials,
    setGeneratingMaterials,
    generateDialog,
    setGenerateDialog,
    handleGeneratePlan,
    handleRegeneratePlan,
    handleGenerateMaterials,
    confirmGenerate,
  };
};
